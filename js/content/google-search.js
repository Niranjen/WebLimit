"use strict";

/**
 * WebLimit Google Search Content Script
 *
 * Responsibilities:
 * - Hide recognised Google AI Overview elements
 * - Prioritise organic search results
 * - Preserve recognised sponsored search results
 *
 * Security restrictions:
 * - Runs only on supported Google Search pages
 * - Executes inside Chrome's isolated JavaScript world
 * - Cannot modify application settings through messaging
 * - Does not receive the user's blocklist
 * - Does not collect search queries or browsing history
 */

(() => {

    // Ignore pages other than Google Search.
    if (location.pathname !== "/search") {
        return;
    }

    const SPONSORED_SELECTORS = [
        "#tads",
        "#tadsb",
        "#bottomads"
    ];

    let observer = null;

    let updateScheduled = false;

    /**
     * Locates the main organic search results.
     */
    function findOrganicResults() {

        return document.querySelector("#rso") ||

            document.querySelector("#search");
    }

    /**
     * Determines whether an element appears before
     * another element in document order.
     */
    function appearsBefore(element, reference) {

        return Boolean(

            element.compareDocumentPosition(
                reference
            ) & Node.DOCUMENT_POSITION_FOLLOWING

        );
    }

    /**
     * Moves recognised sponsored search sections below
     * organic search results.
     *
     * Sponsored labels and links remain unchanged.
     * No advertisement clicks are simulated.
     */
    function moveSponsoredResults() {

        const organic = findOrganicResults();

        if (!organic || !organic.parentElement) {
            return;
        }

        const selector =
            SPONSORED_SELECTORS.join(",");

        const sponsoredElements =
            document.querySelectorAll(selector);

        let insertionPoint = organic;

        for (const sponsored of sponsoredElements) {

            // Never relocate the organic results themselves
            // or a container that contains them.
            if (

                sponsored === organic ||

                sponsored.contains(organic)

            ) {
                continue;
            }

            // Avoid moving nested sponsored containers twice.
            if (
                sponsored.parentElement?.closest(
                    selector
                )
            ) {
                continue;
            }

            const insideOrganic =
                organic.contains(sponsored);

            const aboveOrganic =
                appearsBefore(sponsored, organic);

            // Leave sponsored results already below
            // organic results in their original positions.
            if (!insideOrganic && !aboveOrganic) {
                continue;
            }

            insertionPoint.after(sponsored);

            insertionPoint = sponsored;
        }
    }

    /**
     * Schedules at most one filtering operation per
     * animation frame.
     *
     * Prevents repeated processing during rapid DOM updates.
     */
    function scheduleUpdate() {

        if (updateScheduled) {
            return;
        }

        updateScheduled = true;

        requestAnimationFrame(() => {

            updateScheduled = false;

            if (location.pathname === "/search") {

                moveSponsoredResults();
            }

        });
    }

    /**
     * Observes dynamically loaded search result elements.
     *
     * Avoids continuous polling using setInterval().
     */
    function startObserver() {

        if (
            observer ||
            !document.documentElement
        ) {
            return;
        }

        observer = new MutationObserver(

            scheduleUpdate

        );

        observer.observe(

            document.documentElement,

            {
                childList: true,
                subtree: true
            }

        );
    }

    /**
     * Stops observing when the document is unloaded.
     */
    function stopObserver() {

        if (observer) {

            observer.disconnect();

            observer = null;
        }
    }

    /**
     * Retrieves authorised, non-sensitive preferences.
     *
     * Does not access chrome.storage.local directly.
     */
    async function getDisplaySettings() {

        const response =
            await chrome.runtime.sendMessage({

                type: "GET_DISPLAY"

            });

        if (

            !response?.ok ||

            !response.data ||

            typeof response.data.hideAIOverview
                !== "boolean" ||

            typeof response.data.prioritiseOrganicResults
                !== "boolean"

        ) {

            throw new Error(
                "Invalid display settings."
            );
        }

        return response.data;
    }

    /**
     * Applies the user's Google Search preferences.
     *
     * Existing pages must be refreshed after settings
     * are changed through the extension popup.
     */
    async function initialise() {

        const settings =
            await getDisplaySettings();

        document.documentElement.toggleAttribute(

            "data-weblimit-hide-ai",

            settings.hideAIOverview

        );

        if (settings.prioritiseOrganicResults) {

            moveSponsoredResults();

            startObserver();
        }
    }

    // Stop processing when the document is being unloaded.
    window.addEventListener(

        "pagehide",

        stopObserver

    );

    // Restore behaviour if the document is restored
    // from the browser's back-forward cache.
    window.addEventListener(

        "pageshow",

        event => {

            if (event.persisted) {

                initialise().catch(() => {});
            }

        }
    );

    // Fail without exposing internal information.
    initialise().catch(() => {});

})();