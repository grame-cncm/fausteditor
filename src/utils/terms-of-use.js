/**
 * @fileoverview Terms of use of the FaustWeb compilation service.
 *
 * Code sent to the service stays in its cache, where anyone who knows its
 * identifier can retrieve it, and the service may stop at any time. Every
 * upload of code to the service therefore calls `confirmTerms()` first and
 * sends nothing when it resolves to false. The terms are shown in
 * `#termswrapper` (index.html) with Decline and "Accept and send" until the
 * user accepts them, then never again for the same version of the text. A
 * `.terms-of-use-link` shows them for reading only, with a Close button.
 */

import { getStorageItemValue, setStorageItemValue } from "./local-storage";

/**
 * Version of the terms of use shown in `#termswrapper`: the date of the text.
 * Change it when the text changes, so that every user accepts the new one.
 */
export const TERMS_OF_USE_VERSION = "2026-12-07";

/** Top-level localStorage key of the editor, shared with its settings. */
const STORAGE_ITEM = "FaustEditor";

/** Property of the `FaustEditor` item that holds the accepted version. */
const STORAGE_KEY = "terms_of_use";

/** Settles the pending `confirmTerms()`, if any. */
let settle = null;

/**
 * @returns {boolean} true when the current version of the terms was accepted.
 * False when storage is blocked: the terms are then asked again.
 */
export function isTermsAccepted() {
    try {
        return getStorageItemValue(STORAGE_ITEM, STORAGE_KEY) === TERMS_OF_USE_VERSION;
    } catch (error) {
        return false;
    }
}

/**
 * Records that the current version of the terms was accepted. When storage
 * is blocked, nothing is remembered and the terms are asked again next time.
 */
function rememberAcceptance() {
    try {
        setStorageItemValue(STORAGE_ITEM, STORAGE_KEY, TERMS_OF_USE_VERSION);
    } catch (error) {
        console.warn("The acceptance of the terms of use could not be stored:", error);
    }
}

/** @returns {boolean} true while the terms are shown. */
function isShown() {
    return document.getElementById("termswrapper").style.display === "block";
}

/**
 * Shows the terms: with Decline and "Accept and send" when an answer is
 * awaited, with Close only when they are shown for reading.
 *
 * @param {boolean} asking
 */
function showTerms(asking) {
    document.getElementById("terms-asking").style.display = asking ? "" : "none";
    document.getElementById("terms-reading").style.display = asking ? "none" : "";
    document.getElementById("termswrapper").style.display = "block";
    document.querySelector("#termswrapper .terms-text").scrollTop = 0;
    // Focused for Escape and the keyboard, without scrolling the text to its end.
    document.getElementById(asking ? "terms-accept" : "terms-close").focus({ preventScroll: true });
}

/**
 * Settles the pending confirmation once.
 *
 * @param {boolean} accepted
 */
function finish(accepted) {
    const pending = settle;
    settle = null;
    if (pending) pending(accepted);
}

/**
 * Closes the terms. The pending confirmation, if any, is settled before the
 * dialog is hidden, so that a closing dialog cannot answer a later request.
 *
 * @param {boolean} accepted
 */
function closeTerms(accepted) {
    if (accepted) rememberAcceptance();
    finish(accepted);
    document.getElementById("termswrapper").style.display = "none";
}

/**
 * Asks the user to accept the terms of use before code is sent to the
 * compilation service.
 *
 * @returns {Promise<boolean>} true when the current terms were accepted, now
 * or before; false when the user declined them or closed the dialog.
 */
export function confirmTerms() {
    if (isTermsAccepted()) return Promise.resolve(true);
    // A request still waiting for its answer is declined: only the last one is sent.
    finish(false);
    return new Promise((resolve) => {
        settle = resolve;
        showTerms(true);
    });
}

/**
 * Wires the buttons of the terms dialog, its close cross, Escape, a click on
 * its backdrop, and the `.terms-of-use-link` links. Anything but "Accept and
 * send" declines.
 */
export function bindTermsOfUse() {
    const wrapper = document.getElementById("termswrapper");
    document.getElementById("terms-accept").addEventListener("click", () => closeTerms(true));
    document.getElementById("terms-decline").addEventListener("click", () => closeTerms(false));
    document.getElementById("terms-close").addEventListener("click", () => closeTerms(false));
    wrapper.querySelector(".closeBtn").addEventListener("click", () => closeTerms(false));
    wrapper.addEventListener("click", (event) => {
        if (event.target === wrapper) closeTerms(false);
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isShown()) {
            event.preventDefault();
            closeTerms(false);
        }
    });
    for (const link of document.querySelectorAll(".terms-of-use-link")) {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            showTerms(false);
        });
    }
}
