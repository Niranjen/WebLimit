"use strict";

/**
 * WebLimit Automated Security and Functional Tests
 * *
 *
 * These tests validate application logic.
 * They do not replace live browser integration testing
 * or an independent security audit.
 */

const test = require("node:test");

const assert = require("node:assert/strict");

const manifest = require("../manifest.json");

require("../shared/core.js");

require("../background/rule-manager.js");

const core = globalThis.WebLimitCore;

const rules = globalThis.WebLimitRules;

const extensionId = "test-extension";

const popupUrl =
    `chrome-extension://${extensionId}/popup/popup.html`;

const searchSender = {

    id: extensionId,

    url: "https://www.google.com/search?q=test",

    frameId: 0,

    tab: {
        id: 1
    }
};


/* =========================================
   MANIFEST SECURITY
   ========================================= */


test("Extension is named WebLimit", () => {

    assert.equal(

        manifest.name,

        "WebLimit"

    );
});


test("Extension requests minimal permissions", () => {

    assert.deepEqual(

        manifest.permissions,

        [
            "storage",
            "declarativeNetRequest"
        ]

    );

    assert.equal(

        manifest.host_permissions,

        undefined

    );

    assert.equal(

        manifest.optional_host_permissions,

        undefined

    );

    assert.equal(

        manifest.externally_connectable,

        undefined

    );

    assert.equal(

        manifest.web_accessible_resources,

        undefined

    );
});


test("Extension has a restrictive CSP", () => {

    const policy =
        manifest.content_security_policy.extension_pages;

    assert.match(policy, /default-src 'none'/);

    assert.match(policy, /script-src 'self'/);

    assert.match(policy, /connect-src 'none'/);

    assert.match(policy, /object-src 'none'/);

    assert.match(policy, /frame-ancestors 'none'/);

    assert.doesNotMatch(policy, /unsafe-eval/);

    assert.doesNotMatch(policy, /unsafe-inline/);
});


test("Content scripts use isolated execution", () => {

    const script = manifest.content_scripts[0];

    assert.equal(script.world, "ISOLATED");

    assert.equal(script.all_frames, false);
});


test("Content scripts are restricted to Google Search", () => {

    const expected =
        core.GOOGLE_DOMAINS.flatMap(domain => [

            `https://${domain}/search*`,

            `https://www.${domain}/search*`

        ]);

    assert.deepEqual(

        [...manifest.content_scripts[0].matches].sort(),

        expected.sort()

    );
});


/* =========================================
   DOMAIN VALIDATION
   ========================================= */


test("Accepts a standard website domain", () => {

    assert.equal(

        core.normaliseDomain("example.com"),

        "example.com"

    );
});


test("Normalises complete website addresses", () => {

    assert.equal(

        core.normaliseDomain(

            " HTTPS://WWW.Example.COM/articles "

        ),

        "example.com"

    );
});


test("Supports internationalised domains", () => {

    assert.equal(

        core.normaliseDomain("bücher.de"),

        "xn--bcher-kva.de"

    );
});


test("Preserves non-www subdomains", () => {

    assert.equal(

        core.normaliseDomain("shop.example.com"),

        "shop.example.com"

    );
});


test("Removes trailing DNS dots", () => {

    assert.equal(

        core.normaliseDomain("example.com."),

        "example.com"

    );
});


test("Rejects malformed or unsupported domains", () => {

    const invalid = [

        "",

        null,

        undefined,

        {},

        [],

        "javascript:alert(1)",

        "data:text/html,test",

        "file:///private/file",

        "ftp://example.com",

        "https://user:password@example.com",

        "127.0.0.1",

        "[::1]",

        "localhost",

        "a b.com",

        "a\\b.com",

        "*.example.com",

        "-example.com",

        "example..com",

        "exam\u0000ple.com",

        "a".repeat(3000)

    ];

    for (const input of invalid) {

        assert.throws(() => {

            core.normaliseDomain(input);

        });
    }
});


/* =========================================
   STORAGE VALIDATION
   ========================================= */


test("Default filtering settings are enabled", () => {

    const settings = core.readSettings();

    assert.deepEqual(

        settings,

        {

            blockedSites: [],

            blockAds: true,

            hideAIOverview: true,

            prioritiseOrganicResults: true

        }

    );
});


test("Stored domains are normalised and deduplicated", () => {

    const settings = core.readSettings({

        blockedSites: [

            "EXAMPLE.COM",

            "www.example.com",

            "example.org"

        ]

    });

    assert.deepEqual(

        settings.blockedSites,

        [
            "example.com",
            "example.org"
        ]

    );
});


test("Invalid stored preferences are rejected", () => {

    assert.throws(() => {

        core.readSettings({

            blockAds: "true"

        });

    });

    assert.throws(() => {

        core.readSettings({

            blockedSites: ["invalid"]

        });

    });
});


test("Excessive blocklist sizes are rejected", () => {

    const sites = Array.from(

        {
            length: core.MAX_BLOCKED_SITES + 1
        },

        (_, index) => `site${index}.example.com`

    );

    assert.throws(() => {

        core.readSettings({

            blockedSites: sites

        });

    });
});


/* =========================================
   SENDER AUTHORISATION
   ========================================= */


test("Genuine extension popup is authorised", () => {

    assert.equal(

        core.senderRole(

            {

                id: extensionId,

                url: popupUrl

            },

            extensionId,

            popupUrl

        ),

        "popup"

    );
});


test("Top-level Google Search content script is authorised", () => {

    assert.equal(

        core.senderRole(

            searchSender,

            extensionId,

            popupUrl

        ),

        "search"

    );
});


test("Unknown senders are rejected", () => {

    const invalidSenders = [

        {
            ...searchSender,
            id: "another-extension"
        },

        {
            ...searchSender,
            frameId: 1
        },

        {
            ...searchSender,
            url: "https://google.com.example.org/search"
        },

        {
            ...searchSender,
            url: "https://mail.google.com/search"
        },

        {
            ...searchSender,
            url: "https://www.google.com/searchfake"
        },

        {
            ...searchSender,
            url: "http://www.google.com/search"
        },

        {
            ...searchSender,
            url: "https://www.google.com:8443/search"
        },

        {
            id: extensionId,
            url: popupUrl + ".fake"
        }

    ];

    for (const sender of invalidSenders) {

        assert.equal(

            core.senderRole(

                sender,

                extensionId,

                popupUrl

            ),

            null

        );
    }
});


/* =========================================
   MESSAGE ACCESS CONTROL
   ========================================= */


test("Search scripts may retrieve display preferences", () => {

    assert.doesNotThrow(() => {

        core.validateMessage(

            {
                type: "GET_DISPLAY"
            },

            "search"

        );
    });
});


test("Search scripts cannot read or modify the blocklist", () => {

    const forbidden = [

        {
            type: "GET_SETTINGS"
        },

        {
            type: "ADD_SITE",
            domain: "example.com"
        },

        {
            type: "REMOVE_SITE",
            domain: "example.com"
        },

        {
            type: "SET_FLAG",
            key: "blockAds",
            value: false
        },

        {
            type: "GET_DISPLAY",
            extra: true
        }

    ];

    for (const message of forbidden) {

        assert.throws(() => {

            core.validateMessage(

                message,

                "search"

            );

        });
    }
});


test("Rejects unknown message roles", () => {

    assert.throws(() => {

        core.validateMessage(

            {
                type: "GET_SETTINGS"
            },

            "external"

        );

    });
});


test("Rejects malformed messages and unsafe property names", () => {

    const invalid = [

        null,

        [],

        {
            type: "UNKNOWN"
        },

        {
            type: "SET_FLAG",
            key: "__proto__",
            value: true
        },

        {
            type: "SET_FLAG",
            key: "constructor",
            value: true
        },

        {
            type: "SET_FLAG",
            key: "blockAds",
            value: "false"
        },

        {
            type: "GET_SETTINGS",
            extra: true
        },

        {
            type: "ADD_SITE",
            domain: "file:///private/file"
        }

    ];

    for (const message of invalid) {

        assert.throws(() => {

            core.validateMessage(

                message,

                "popup"

            );

        });
    }
});


/* =========================================
   DATA PRIVACY
   ========================================= */


test("Display settings do not reveal private blocklists", () => {

    const settings = core.readSettings({

        blockedSites: ["example.com"]

    });

    assert.deepEqual(

        core.displaySettings(settings),

        {

            hideAIOverview: true,

            prioritiseOrganicResults: true

        }

    );
});


/* =========================================
   SETTINGS MANAGEMENT
   ========================================= */


test("Adds a website without mutating original settings", () => {

    const original = core.readSettings();

    const updated = core.changeSettings(

        original,

        {
            type: "ADD_SITE",
            domain: "example.com"
        }

    );

    assert.deepEqual(

        original.blockedSites,

        []

    );

    assert.deepEqual(

        updated.blockedSites,

        ["example.com"]

    );
});


test("Duplicate websites are rejected", () => {

    const settings = core.readSettings({

        blockedSites: ["example.com"]

    });

    assert.throws(() => {

        core.changeSettings(

            settings,

            {
                type: "ADD_SITE",
                domain: "www.example.com"
            }

        );
    });
});


test("Removes a blocked website", () => {

    const settings = core.readSettings({

        blockedSites: ["example.com"]

    });

    const updated = core.changeSettings(

        settings,

        {
            type: "REMOVE_SITE",
            domain: "example.com"
        }

    );

    assert.deepEqual(

        updated.blockedSites,

        []

    );
});


test("Allows approved Boolean preference updates", () => {

    const settings = core.readSettings();

    const updated = core.changeSettings(

        settings,

        {

            type: "SET_FLAG",

            key: "hideAIOverview",

            value: false

        }

    );

    assert.equal(

        updated.hideAIOverview,

        false

    );

    assert.equal(

        settings.hideAIOverview,

        true

    );
});


/* =========================================
   NETWORK RULE GENERATION
   ========================================= */


test("Creates an advertisement blocking rule by default", () => {

    const generated = rules.build(

        core.readSettings()

    );

    assert.equal(

        generated.length,

        1

    );

    assert.equal(

        generated[0].action.type,

        "block"

    );
});


test("Advertisement rules exclude supported Google initiators", () => {

    const rule = rules.createAdRule();

    assert.deepEqual(

        rule.condition.excludedInitiatorDomains,

        [...core.GOOGLE_DOMAINS]

    );
});


test("Advertisement rules do not block direct navigation", () => {

    const rule = rules.createAdRule();

    assert.equal(

        rule.condition.resourceTypes.includes(

            "main_frame"

        ),

        false

    );
});


test("Website rules include navigation and embedded frames", () => {

    const rule = rules.createWebsiteRule(

        ["example.com"]

    );

    assert.deepEqual(

        rule.condition.resourceTypes,

        [
            "main_frame",
            "sub_frame"
        ]

    );

    assert.deepEqual(

        rule.condition.requestDomains,

        ["example.com"]

    );
});


test("Website blocking has higher priority than ad blocking", () => {

    const website = rules.createWebsiteRule(

        ["example.com"]

    );

    const advertisement = rules.createAdRule();

    assert.ok(

        website.priority > advertisement.priority

    );
});


test("Disabling ad blocking preserves website blocking", () => {

    const generated = rules.build(

        core.readSettings({

            blockAds: false,

            blockedSites: ["example.com"]

        })

    );

    assert.equal(generated.length, 1);

    assert.equal(generated[0].id, 2);
});


test("Empty blocklist with ads disabled generates no rules", () => {

    const generated = rules.build(

        core.readSettings({

            blockAds: false,

            blockedSites: []

        })

    );

    assert.deepEqual(generated, []);
});


test("Generated rule identifiers are unique", () => {

    const generated = rules.build(

        core.readSettings({

            blockedSites: ["example.com"]

        })

    );

    const identifiers = generated.map(

        rule => rule.id

    );

    assert.equal(

        new Set(identifiers).size,

        identifiers.length

    );
});