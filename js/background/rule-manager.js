"use strict";

/**
 * WebLimit Network Rule Manager
 *
 * Responsibilities:
 * - Generate website blocking rules
 * - Generate advertisement blocking rules
 * - Synchronise Chrome's dynamic network rules
 *
 * Chrome performs blocking without exposing request
 * contents to WebLimit.
 *
 * Reference:
 * https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest
 */

globalThis.WebLimitRules = (() => {

    const core = globalThis.WebLimitCore;

    const AD_RULE_ID = 1;

    const WEBSITE_RULE_ID = 2;

    /**
     * Creates a network advertisement blocking rule.
     *
     * Google Search initiators are excluded to help
     * preserve sponsored search results.
     */
    function createAdRule() {

        return {

            id: AD_RULE_ID,

            priority: 1,

            action: {
                type: "block"
            },

            condition: {

                requestDomains: [
                    ...core.AD_DOMAINS
                ],

                excludedInitiatorDomains: [
                    ...core.GOOGLE_DOMAINS
                ],

                domainType: "thirdParty",

                // Do not prevent direct website navigation
                // through the advertisement rule.
                resourceTypes: [
                    "sub_frame",
                    "script",
                    "image",
                    "stylesheet",
                    "xmlhttprequest",
                    "media",
                    "font",
                    "ping",
                    "other"
                ]
            }
        };
    }

    /**
     * Creates a rule blocking user-selected websites.
     *
     * requestDomains also matches subdomains.
     *
     * Example:
     * example.com blocks www.example.com and
     * shop.example.com.
     */
    function createWebsiteRule(domains) {

        return {

            id: WEBSITE_RULE_ID,

            priority: 100,

            action: {
                type: "block"
            },

            condition: {

                requestDomains: [...domains],

                // Block both top-level navigation and
                // embedded website frames.
                resourceTypes: [
                    "main_frame",
                    "sub_frame"
                ]
            }
        };
    }

    /**
     * Generates the complete dynamic ruleset.
     */
    function build(settings) {

        const validated = core.readSettings(settings);

        const rules = [];

        if (validated.blockAds) {

            rules.push(
                createAdRule()
            );
        }

        if (validated.blockedSites.length > 0) {

            rules.push(

                createWebsiteRule(
                    validated.blockedSites
                )
            );
        }

        return rules;
    }

    /**
     * Atomically replaces the previous dynamic rules.
     *
     * No request history, matched-rule history or
     * browsing statistics are collected.
     */
    async function apply(settings) {

        const nextRules = build(settings);

        const existingRules =
            await chrome.declarativeNetRequest
                .getDynamicRules();

        await chrome.declarativeNetRequest
            .updateDynamicRules({

                removeRuleIds: existingRules.map(
                    rule => rule.id
                ),

                addRules: nextRules

            });
    }

    return Object.freeze({

        createAdRule,
        createWebsiteRule,
        build,
        apply

    });

})();