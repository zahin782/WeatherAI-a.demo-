/**
 * main.js — Global UI utilities for Weather AI.
 * Runs on every page; keeps things small and side-effect-free.
 */

(function () {
  "use strict";

  // ── Mobile Navigation ────────────────────────────────────────
  function initMobileNav() {
    const toggle = document.querySelector(".nav__toggle");
    const navLinks = document.querySelector(".nav__links");

    if (!toggle || !navLinks) return;

    toggle.addEventListener("click", function () {
      const isOpen = navLinks.classList.toggle("nav__links--open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });

    // Close nav when a link is clicked (mobile UX)
    navLinks.querySelectorAll(".nav__link").forEach(function (link) {
      link.addEventListener("click", function () {
        navLinks.classList.remove("nav__links--open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });

    // Close nav on outside click
    document.addEventListener("click", function (event) {
      if (
        !toggle.contains(event.target) &&
        !navLinks.contains(event.target)
      ) {
        navLinks.classList.remove("nav__links--open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // ── Flash Message Dismissal ──────────────────────────────────
  function initFlashMessages() {
    document.querySelectorAll(".flash__close").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const flash = btn.closest(".flash");
        if (flash) {
          flash.style.transition = "opacity 200ms ease";
          flash.style.opacity = "0";
          setTimeout(function () {
            flash.remove();
          }, 200);
        }
      });
    });
  }

  // ── Initialise ───────────────────────────────────────────────
  document.addEventListener("DOMContentLoaded", function () {
    initMobileNav();
    initFlashMessages();
  });
})();
