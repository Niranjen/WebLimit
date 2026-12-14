"use strict";

/**
 * WebLimit Popup Controller
 *
 * Responsibilities:
 * - Display saved preferences
 * - Manage the blocked website list
 * - Process user interactions
 * - Communicate with the protected service worker
 *
 * Security:
 * - No direct storage modification
 * - No direct network-rule modification
 * - No innerHTML
 * - No dynamic code execution
 * - No external network requests
 */

(() => {

    const SETTINGS = Object.freeze([

        "blockAds",

        "hideAIOverview",

        "prioritiseOrganicResults"

    ]);

    // Cache DOM references.
    const elements = {

        controls:
            document.getElementById("controls"),

        domain:
            document.getElementById("domain"),

        form:
            document.getElementById("siteForm"),

        list:
            document.getElementById("sites"),

        count:
            document.getElementById("blockedCount"),

        empty:
            document.getElementById("emptyState"),

        status:
            document.getElementById("status")

    };

    // Store the last successfully retrieved configuration.
    let currentSettings = null;

    // Prevent simultaneous configuration operations.
    let busy = false;

    /**
     * Sends an application message to the service worker.
     */
    async function request(message) {

        const response =
            await chrome.runtime.sendMessage(message);

        if (!response?.ok) {

            throw new Error(

                response?.error ||

                "WebLimit is currently unavailable."

            );
        }

        return response.data;
    }

    /**
     * Displays a status message safely.
     *
     * textContent prevents the message from being
     * interpreted as executable HTML.
     */
    function showStatus(message = "", isError = false) {

        elements.status.textContent = message;

        elements.status.classList.toggle(

            "error",

            isError

        );
    }

    /**
     * Creates a blocked website list item.
     *
     * User-provided domains are never inserted using
     * innerHTML or string-based HTML construction.
     */
    function createWebsiteItem(domain) {

        const item = document.createElement("li");

        item.className = "website-item";

        const name = document.createElement("span");

        name.className = "website-domain";

        name.textContent = domain;

        const button =
            document.createElement("button");

        button.type = "button";

        button.className = "remove-button";

        button.textContent = "Remove";

        button.setAttribute(

            "aria-label",

            `Unblock ${domain}`

        );

        button.addEventListener("click", () => {

            removeWebsite(domain);

        });

        item.append(name, button);

        return item;
    }

    /**
     * Renders the saved blocked website list.
     */
    function renderBlocklist() {

        elements.list.replaceChildren();

        const fragment =
            document.createDocumentFragment();

        for (
            const domain of currentSettings.blockedSites
        ) {

            fragment.append(

                createWebsiteItem(domain)

            );
        }

        elements.list.append(fragment);

        const count =
            currentSettings.blockedSites.length;

        elements.count.textContent =
            `${count} blocked`;

        elements.empty.hidden = count > 0;
    }

    /**
     * Updates all interface controls using saved settings.
     */
    function render() {

        for (const key of SETTINGS) {

            document.getElementById(key).checked =
                currentSettings[key];
        }

        renderBlocklist();
    }

    /**
     * Executes a configuration operation.
     *
     * Restores the last known configuration if an
     * operation fails.
     */
    async function update(
        message,
        successMessage = ""
    ) {

        if (busy) {
            return false;
        }

        busy = true;

        elements.controls.disabled = true;

        showStatus();

        try {

            currentSettings = await request(message);

            render();

            showStatus(successMessage);

            return true;

        } catch (error) {

            if (currentSettings) {

                render();
            }

            showStatus(

                error.message,

                true

            );

            return false;

        } finally {

            busy = false;

            elements.controls.disabled =
                currentSettings === null;
        }
    }

    /**
     * Adds a website to the persistent blocklist.
     */
    async function addWebsite(event) {

        event.preventDefault();

        const domain =
            elements.domain.value.trim();

        if (!domain) {

            showStatus(

                "Enter a website domain.",

                true

            );

            return;
        }

        const success = await update(

            {

                type: "ADD_SITE",

                domain

            },

            "Website blocked."

        );

        if (success) {

            elements.domain.value = "";

            elements.domain.focus();
        }
    }

    /**
     * Removes a blocked website after explicit confirmation.
     */
    async function removeWebsite(domain) {

        const confirmed = window.confirm(

            `Are you sure you want to unblock ${domain}?`

        );

        if (!confirmed) {
            return;
        }

        await update(

            {

                type: "REMOVE_SITE",

                domain

            },

            "Website unblocked."

        );
    }

    /**
     * Registers change listeners for supported preferences.
     */
    function registerSettingsListeners() {

        for (const key of SETTINGS) {

            const control =
                document.getElementById(key);

            control.addEventListener(

                "change",

                event => {

                    update(

                        {

                            type: "SET_FLAG",

                            key,

                            value: event.target.checked

                        },

                        "Settings saved. Refresh open pages."

                    );

                }
            );
        }
    }

    /**
     * Initialises the popup.
     */
    function initialise() {

        elements.form.addEventListener(

            "submit",

            addWebsite

        );

        registerSettingsListeners();

        update({

            type: "GET_SETTINGS"

        });
    }

    initialise();

})();