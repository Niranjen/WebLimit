"use strict";

/**
 * WebLimit Core Module
 *
 * Responsibilities:
 * - Application configuration
 * - Domain validation
 * - Stored settings validation
 * - Message authorisation
 * - Access control
 * - Immutable settings updates
 *
 * This module does not communicate with external services.
 */

globalThis.WebLimitCore = (() => {

    const STORAGE_KEY = "settings";

    const MAX_BLOCKED_SITES = 1000;

    const MAX_INPUT_LENGTH = 2048;

    // Only these configuration properties may be modified.
    const BOOLEAN_SETTINGS = Object.freeze([
        "blockAds",
        "hideAIOverview",
        "prioritiseOrganicResults"
    ]);

    // Default application settings.
    const DEFAULT_SETTINGS = Object.freeze({
        blockedSites: Object.freeze([]),
        blockAds: true,
        hideAIOverview: true,
        prioritiseOrganicResults: true
    });

    // Supported regional Google Search domains.
    const GOOGLE_DOMAINS = Object.freeze([
        "google.com",
        "google.com.au",
        "google.com.qa",
        "google.co.uk",
        "google.co.in",
        "google.ae",
        "google.ca",
        "google.de",
        "google.fr",
        "google.co.nz",
        "google.com.sg"
    ]);

    // Common third-party advertisement providers.
    const AD_DOMAINS = Object.freeze([
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "adnxs.com",
        "adsrvr.org",
        "adform.net",
        "rubiconproject.com",
        "pubmatic.com",
        "openx.net",
        "criteo.com",
        "criteo.net",
        "taboola.com",
        "outbrain.com",
        "amazon-adsystem.com",
        "adroll.com",
        "bidswitch.net",
        "casalemedia.com",
        "smartadserver.com",
        "advertising.com",
        "media.net",
        "yieldmo.com",
        "sharethrough.com"
    ]);

    /**
     * Converts a user-provided website address into
     * a validated domain.
     *
     * Example:
     * https://www.example.com/articles
     * becomes example.com.
     *
     * @param {string} input
     * @returns {string}
     */
    function normaliseDomain(input) {

        // Reject unsupported input types and excessive input.
        if (
            typeof input !== "string" ||
            input.length > MAX_INPUT_LENGTH
        ) {
            throw new Error("Invalid website address.");
        }

        const value = input.trim();

        // Reject whitespace, backslashes and control characters.
        if (
            !value ||
            /[\s\\\u0000-\u001F\u007F]/u.test(value)
        ) {
            throw new Error("Enter a valid website domain.");
        }

        let url;

        try {

            // Add HTTPS when the user enters only a domain.
            url = new URL(
                value.includes("://")
                    ? value
                    : `https://${value}`
            );

        } catch {

            throw new Error("Invalid website address.");
        }

        // Reject executable schemes and local file addresses.
        if (!["http:", "https:"].includes(url.protocol)) {

            throw new Error(
                "Only HTTP and HTTPS websites are supported."
            );
        }

        // Embedded credentials are unnecessary and unsafe.
        if (url.username || url.password) {

            throw new Error(
                "Website addresses must not contain credentials."
            );
        }

        // Normalise the hostname.
        const domain = url.hostname
            .toLowerCase()
            .replace(/\.$/, "")
            .replace(/^(?:www\.)+/, "");

        // Validate DNS labels and the overall domain length.
        const domainPattern =
            /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

        if (!domainPattern.test(domain)) {

            throw new Error(
                "Enter a valid domain rather than an IP address."
            );
        }

        return domain;
    }

    /**
     * Validates and reconstructs settings from local storage.
     *
     * Unknown properties are ignored rather than copied
     * into the application configuration.
     *
     * @param {object} raw
     * @returns {object}
     */
    function readSettings(raw = {}) {

        if (
            !raw ||
            typeof raw !== "object" ||
            Array.isArray(raw)
        ) {
            throw new Error("Invalid stored settings.");
        }

        const sites = Object.hasOwn(raw, "blockedSites")
            ? raw.blockedSites
            : [];

        // Enforce blocklist size and structure.
        if (
            !Array.isArray(sites) ||
            sites.length > MAX_BLOCKED_SITES
        ) {
            throw new Error("Invalid stored blocklist.");
        }

        // Normalise domains, remove duplicates and sort.
        const settings = {

            blockedSites: [
                ...new Set(
                    sites.map(normaliseDomain)
                )
            ].sort()

        };

        // Validate every supported Boolean preference.
        for (const key of BOOLEAN_SETTINGS) {

            const value = Object.hasOwn(raw, key)
                ? raw[key]
                : DEFAULT_SETTINGS[key];

            if (typeof value !== "boolean") {

                throw new Error(
                    "Invalid stored preference."
                );
            }

            settings[key] = value;
        }

        return settings;
    }

    /**
     * Determines whether a URL belongs to a supported
     * Google Search page.
     *
     * Exact hostname matching prevents deceptive domains
     * such as google.com.example.org from being accepted.
     *
     * @param {string} input
     * @returns {boolean}
     */
    function isGoogleSearch(input) {

        if (typeof input !== "string") {
            return false;
        }

        try {

            const url = new URL(input);

            return (

                url.protocol === "https:" &&

                !url.port &&

                !url.username &&

                !url.password &&

                url.pathname === "/search" &&

                GOOGLE_DOMAINS.some(domain =>

                    url.hostname === domain ||

                    url.hostname === `www.${domain}`

                )
            );

        } catch {

            return false;
        }
    }

    /**
     * Identifies an authorised message sender.
     *
     * Uses Chrome-provided sender metadata rather than
     * trusting a role supplied inside the message.
     *
     * @returns {string|null}
     */
    function senderRole(
        sender,
        extensionId,
        popupUrl
    ) {

        // Reject messages from unknown extensions.
        if (
            !sender ||
            sender.id !== extensionId
        ) {
            return null;
        }

        // Authorise the extension popup.
        if (sender.url === popupUrl) {
            return "popup";
        }

        // Authorise top-level Google Search content scripts.
        if (

            sender.frameId === 0 &&

            sender.tab &&

            isGoogleSearch(sender.url)

        ) {
            return "search";
        }

        return null;
    }

    /**
     * Checks that a message contains exactly the expected
     * properties.
     *
     * Unexpected properties are rejected.
     */
    function exactKeys(message, keys) {

        return Boolean(

            message &&

            typeof message === "object" &&

            !Array.isArray(message) &&

            Object.keys(message).length === keys.length &&

            keys.every(key =>
                Object.hasOwn(message, key)
            )
        );
    }

    /**
     * Validates messages according to the sender's role.
     *
     * Google content scripts may only retrieve display
     * preferences. They cannot read or modify the blocklist.
     */
    function validateMessage(message, role) {

        if (role === "search") {

            if (

                exactKeys(message, ["type"]) &&

                message.type === "GET_DISPLAY"

            ) {
                return;
            }

            throw new Error("Request not permitted.");
        }

        // Unknown roles have no application permissions.
        if (role !== "popup") {

            throw new Error("Request not permitted.");
        }

        switch (message?.type) {

            case "GET_SETTINGS":

                if (exactKeys(message, ["type"])) {
                    return;
                }

                break;

            case "ADD_SITE":
            case "REMOVE_SITE":

                if (
                    exactKeys(message, ["type", "domain"])
                ) {

                    normaliseDomain(message.domain);

                    return;
                }

                break;

            case "SET_FLAG":

                if (

                    exactKeys(
                        message,
                        ["type", "key", "value"]
                    ) &&

                    BOOLEAN_SETTINGS.includes(
                        message.key
                    ) &&

                    typeof message.value === "boolean"

                ) {
                    return;
                }

                break;
        }

        throw new Error("Invalid request.");
    }

    /**
     * Returns only non-sensitive display preferences.
     *
     * The blocklist is deliberately excluded.
     */
    function displaySettings(settings) {

        return {

            hideAIOverview:
                settings.hideAIOverview,

            prioritiseOrganicResults:
                settings.prioritiseOrganicResults

        };
    }

    /**
     * Creates an updated settings object without
     * modifying the original object.
     */
    function changeSettings(settings, message) {

        validateMessage(message, "popup");

        const next = readSettings(settings);

        switch (message.type) {

            case "ADD_SITE": {

                const domain = normaliseDomain(
                    message.domain
                );

                if (
                    next.blockedSites.includes(domain)
                ) {

                    throw new Error(
                        "Website is already blocked."
                    );
                }

                if (
                    next.blockedSites.length >=
                    MAX_BLOCKED_SITES
                ) {

                    throw new Error(
                        "The website blocklist is full."
                    );
                }

                next.blockedSites.push(domain);

                next.blockedSites.sort();

                break;
            }

            case "REMOVE_SITE": {

                const domain = normaliseDomain(
                    message.domain
                );

                next.blockedSites =
                    next.blockedSites.filter(
                        site => site !== domain
                    );

                break;
            }

            case "SET_FLAG":

                // The property name has already been validated.
                next[message.key] = message.value;

                break;

            default:

                throw new Error(
                    "Unsupported settings operation."
                );
        }

        return next;
    }

    // Prevent accidental modification of the public module API.
    return Object.freeze({

        STORAGE_KEY,
        MAX_BLOCKED_SITES,
        BOOLEAN_SETTINGS,
        DEFAULT_SETTINGS,
        GOOGLE_DOMAINS,
        AD_DOMAINS,

        normaliseDomain,
        readSettings,
        isGoogleSearch,
        senderRole,
        validateMessage,
        displaySettings,
        changeSettings

    });

})();