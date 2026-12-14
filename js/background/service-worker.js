"use strict";

/**
 * WebLimit Background Service Worker
 *
 * Responsibilities:
 * - Protect local storage
 * - Authenticate message senders
 * - Enforce access control
 * - Manage persistent settings
 * - Synchronise browser-managed blocking rules
 *
 * No external network requests are performed.
 */

importScripts(
    "../shared/core.js",
    "rule-manager.js"
);

const core = globalThis.WebLimitCore;

const rules = globalThis.WebLimitRules;

// Serialise operations to prevent conflicting updates.
let operationQueue = Promise.resolve();

// Tracks successful initialisation of the service worker.
let ready = false;

/**
 * Adds an operation to the processing queue.
 *
 * Failed operations do not prevent later operations
 * from being processed.
 */
function enqueue(operation) {

    const result = operationQueue.then(operation);

    operationQueue = result.catch(() => {});

    return result;
}

/**
 * Reads and validates locally stored settings.
 */
async function loadSettings() {

    const stored = await chrome.storage.local.get(
        core.STORAGE_KEY
    );

    return core.readSettings(
        stored[core.STORAGE_KEY]
    );
}

/**
 * Restricts storage access to trusted extension contexts.
 *
 * Content scripts cannot directly retrieve the blocklist
 * through chrome.storage.local after this restriction
 * has been established.
 *
 * Reference:
 * https://developer.chrome.com/docs/extensions/reference/api/storage
 */
async function protectStorage() {

    await chrome.storage.local.setAccessLevel({

        accessLevel: "TRUSTED_CONTEXTS"

    });
}

/**
 * Initialises storage security and reconciles dynamic rules
 * before accepting application requests.
 */
async function ensureReady() {

    if (ready) {
        return;
    }

    await protectStorage();

    const settings = await loadSettings();

    await rules.apply(settings);

    ready = true;
}

/**
 * Updates network rules and persistent storage.
 *
 * Attempts to restore previous network rules if
 * saving the updated configuration fails.
 */
async function saveSettings(previous, next) {

    await rules.apply(next);

    try {

        await chrome.storage.local.set({

            [core.STORAGE_KEY]: next

        });

    } catch {

        // Force reconciliation during the next request.
        ready = false;

        try {

            await rules.apply(previous);

        } catch {

            // Avoid logging private blocklist information.
            console.error(
                "WebLimit rule reconciliation failed."
            );
        }

        throw new Error(
            "Unable to save settings. Please retry."
        );
    }

    return next;
}

/**
 * Processes an authenticated and validated request.
 */
async function handleMessage(message, role) {

    await ensureReady();

    const previous = await loadSettings();

    // Content scripts receive only display preferences.
    if (role === "search") {

        return core.displaySettings(previous);
    }

    // Complete settings are available to the popup.
    if (message.type === "GET_SETTINGS") {

        return previous;
    }

    const next = core.changeSettings(
        previous,
        message
    );

    return saveSettings(previous, next);
}

/**
 * Initialises the extension safely.
 */
function initialise() {

    enqueue(ensureReady).catch(() => {

        console.error(
            "WebLimit initialisation failed."
        );

    });
}

/**
 * Handles extension installation and updates.
 */
chrome.runtime.onInstalled.addListener(() => {

    ready = false;

    initialise();

});

/**
 * Reconciles saved settings when Chrome starts.
 */
chrome.runtime.onStartup.addListener(() => {

    ready = false;

    initialise();

});

/**
 * Accepts messages only from authorised extension contexts.
 *
 * No external website messaging interface is registered.
 */
chrome.runtime.onMessage.addListener(

    (message, sender, sendResponse) => {

        const role = core.senderRole(

            sender,

            chrome.runtime.id,

            chrome.runtime.getURL(
                "html/popup/popup.html"
            )
        );

        // Reject unknown senders.
        if (!role) {
            return false;
        }

        try {

            core.validateMessage(
                message,
                role
            );

        } catch (error) {

            sendResponse({

                ok: false,

                error: error.message

            });

            return false;
        }

        enqueue(() => handleMessage(message, role))

            .then(data => {

                sendResponse({

                    ok: true,

                    data

                });

            })

            .catch(() => {

                // Do not expose internal stack traces or
                // sensitive diagnostic information.
                sendResponse({

                    ok: false,

                    error:
                        "Operation failed. Check your input or retry."

                });

            });

        // Keep the response channel open for async work.
        return true;
    }
);

// Also initialise whenever the service worker is restarted.
initialise();