/*
 * The 90-day availability-strip presentation is inspired by ElfHosted's
 * status page: https://github.com/elfhosted/status.elfhosted.com/blob/master/assets/availability.js
 * This implementation reads Upptime's summary.json and per-site history YAML.
 */
(function () {
  "use strict";

  const rawBase =
    "https://raw.githubusercontent.com/ansible-community/status-page/master";
  const dayCount = 90;
  let sitesBySlug = new Map();

  function dateKey(date) {
    return [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");
  }

  function readStartTime(yaml) {
    const match = yaml.match(/^startTime:\s*(.+?)\s*$/m);
    if (!match) return null;
    const date = new Date(match[1]);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  async function loadStartTime(slug) {
    try {
      const response = await fetch(
        `${rawBase}/history/${encodeURIComponent(slug)}.yml`,
        {
          cache: "no-store",
        },
      );
      if (!response.ok) return null;
      return readStartTime(await response.text());
    } catch (_error) {
      return null;
    }
  }

  function uptimeRows(site, startTime) {
    const now = new Date();
    const todayStart = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );
    const todayElapsed = Math.max(
      0,
      Math.floor((now.getTime() - todayStart) / 60000),
    );
    const rows = [];

    for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
      const day = new Date(todayStart);
      day.setUTCDate(day.getUTCDate() - offset);
      const key = dateKey(day);
      const dayStart = day.getTime();
      const dayEnd = dayStart + 1440 * 60000;

      if (!startTime || startTime.getTime() >= dayEnd) {
        rows.push({ key, tier: "nodata", minutesDown: null, observed: 0 });
        continue;
      }

      const observedFrom = Math.max(dayStart, startTime.getTime());
      const observedTo = Math.min(dayEnd, now.getTime());
      let observed = Math.max(
        0,
        Math.floor((observedTo - observedFrom) / 60000),
      );
      if (dayStart === todayStart) observed = Math.min(observed, todayElapsed);

      if (!observed) {
        rows.push({ key, tier: "nodata", minutesDown: null, observed: 0 });
        continue;
      }

      const reported = Number((site.dailyMinutesDown || {})[key] || 0);
      const minutesDown = Math.min(Math.max(0, reported), observed);
      const downFraction = minutesDown / observed;
      const tier =
        minutesDown === 0
          ? "up"
          : downFraction < 0.01
            ? "minor"
            : downFraction < 0.05
              ? "major"
              : "outage";

      rows.push({ key, tier, minutesDown, observed });
    }

    return rows;
  }

  function describe(row) {
    if (row.minutesDown === null) return "Not yet monitored";
    if (!row.minutesDown) return "No downtime recorded";
    if (row.minutesDown >= 60) {
      const hours = Math.floor(row.minutesDown / 60);
      const minutes = row.minutesDown % 60;
      return `${hours}h ${minutes}m downtime`;
    }
    return `${row.minutesDown}m downtime`;
  }

  function addBars(article, site, startTime) {
    if (article.dataset.availabilityBars === "true") return;

    const heading = article.querySelector("h4");
    const valueBlocks = Array.from(article.children).filter(
      (child) => child.tagName === "DIV",
    );
    const uptimeBlock = valueBlocks[0];
    const uptimeValue = uptimeBlock && uptimeBlock.querySelector(".data");
    if (!heading || !uptimeBlock || !uptimeValue) return;

    article.dataset.availabilityBars = "true";

    const topRow = document.createElement("div");
    topRow.className = "ansible-card-top";
    article.insertBefore(topRow, heading);
    topRow.append(heading, uptimeBlock);

    uptimeBlock.classList.add("ansible-uptime");
    uptimeBlock.replaceChildren(uptimeValue);
    valueBlocks.slice(1).forEach((block) => block.remove());

    const rows = uptimeRows(site, startTime);
    const observed = rows.reduce((total, row) => total + row.observed, 0);
    const downtime = rows.reduce(
      (total, row) => total + (row.minutesDown === null ? 0 : row.minutesDown),
      0,
    );
    if (observed > 0) {
      uptimeValue.textContent = `${(100 - (downtime / observed) * 100).toFixed(2)}%`;
    }

    const bars = document.createElement("div");
    bars.className = "ansible-availability-bars";
    bars.setAttribute("role", "img");
    bars.setAttribute(
      "aria-label",
      `Last ${dayCount} days of availability for ${site.name}`,
    );

    rows.forEach((row) => {
      const bar = document.createElement("span");
      bar.className = "ansible-day";
      bar.dataset.tier = row.tier;
      bar.dataset.tip = `${row.key} UTC\n${describe(row)}`;
      bar.setAttribute("aria-hidden", "true");
      bars.appendChild(bar);
    });

    article.appendChild(bars);
  }

  function slugFor(article) {
    const link = article.querySelector("h4 a");
    if (!link) return null;
    const match = new URL(link.href, window.location.origin).pathname.match(
      /\/history\/([^/]+)/,
    );
    return match ? decodeURIComponent(match[1]) : null;
  }

  function decorateCards() {
    const liveStatus = document.querySelector("section.live-status");
    const liveStatusHeading = liveStatus && liveStatus.previousElementSibling;
    if (liveStatusHeading && liveStatusHeading.querySelector("form")) {
      liveStatusHeading.classList.add("ansible-history-heading");
    }

    document
      .querySelectorAll("section.live-status article")
      .forEach((article) => {
        const slug = slugFor(article);
        const site = slug && sitesBySlug.get(slug);
        if (site) addBars(article, site.summary, site.startTime);
      });
  }

  async function start() {
    try {
      const response = await fetch(`${rawBase}/history/summary.json`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const summaries = await response.json();
      const entries = await Promise.all(
        summaries.map(async (summary) => [
          summary.slug,
          {
            summary,
            startTime: await loadStartTime(summary.slug),
          },
        ]),
      );
      sitesBySlug = new Map(entries);
      decorateCards();
    } catch (_error) {
      // Leave the normal Upptime cards intact if the public history data is unavailable.
    }
  }

  function initialize() {
    const observer = new MutationObserver(decorateCards);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
