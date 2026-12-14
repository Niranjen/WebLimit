# WebLimit

**Your web. Your limits.**

WebLimit is a lightweight, open-source Chrome extension designed to give users greater control over their browsing experience. It blocks unwanted websites and common advertising networks, hides Google AI Overviews, and prioritises organic search results while preserving supported sponsored content.

Built with privacy, security and accessibility in mind, WebLimit operates locally without accounts, analytics, telemetry or external servers.

## Features

| Feature | Description |
|---------|-------------|
| Website Blocking | Block unwanted websites and their subdomains. |
| Redirect Blocking | Prevent navigation and redirects to blocked domains. |
| Advertisement Blocking | Block requests to recognised third-party advertising networks. |
| AI Overview Removal | Hide recognised Google AI Overviews without disabling other Google AI services. |
| Organic Results First | Move recognised sponsored search results below organic results. |
| Persistent Settings | Retain preferences and blocked websites across browser sessions. |
| Independent Controls | Enable or disable individual content-filtering features. |
| Dark Mode | Automatically adapt to the operating system's appearance. |
| Accessibility | Support keyboard navigation, screen readers and reduced-motion preferences. |

## Privacy by Design

WebLimit is designed around user autonomy and data minimisation.

- No account registration.
- No browsing history collection.
- No personal data collection.
- No analytics or telemetry.
- No external backend.
- No API keys.
- No remote executable code.
- No runtime third-party dependencies.
- No unrestricted access to all website contents.
- Locally stored preferences and blocklists.

For further information, see the [Privacy Policy](PRIVACY.md).

## Security

WebLimit follows the principle of least privilege, requesting only the permissions necessary for its intended functionality.

Its security architecture incorporates:

- Chrome Manifest V3.
- Restrictive Content Security Policy (CSP).
- Isolated content script execution.
- Role-based message authorisation.
- Strict message sender verification.
- Domain and configuration validation.
- Restricted local storage access.
- Browser-managed network filtering.
- Protection against HTML injection through user input.
- Serialised configuration operations.
- Network rule reconciliation and rollback.
- Automated security and functional tests.
- Read-only GitHub Actions workflow permissions.

WebLimit does not request access to browser history, cookies, passwords, location, microphones or cameras.

### Browser Permissions

| Permission | Purpose |
|------------|---------|
| `storage` | Store user preferences and blocked domains locally. |
| `declarativeNetRequest` | Block unwanted website navigation and recognised advertising requests. |
| Restricted Google Search content scripts | Hide AI Overviews and reposition recognised sponsored search results. |

For vulnerability reporting and additional security information, see the [Security Policy](SECURITY.md).

## Installation

WebLimit can be installed locally as an unpacked Chrome extension.

1. Clone this repository or download its source code.
2. Open Google Chrome.
3. Navigate to `chrome://extensions/`.
4. Enable **Developer mode**.
5. Select **Load unpacked**.
6. Select the WebLimit directory containing `manifest.json`.
7. Pin WebLimit to the browser toolbar.
8. Refresh any previously opened webpages.

No compilation process, external server or runtime package installation is required.

### Requirements

- Google Chrome version 120 or later.
- Node.js 20 or later for automated development tests only.

## Usage

### Website Blocking

1. Open WebLimit from the browser toolbar.
2. Enter a website domain.
3. Select **Block**.

Blocking `example.com` also blocks its subdomains, including:

```text
www.example.com
shop.example.com
mail.example.com
```

Blocked domains remain in the local blocklist until explicitly removed.

### Advertisement Blocking

Enable **Block advertisements** to prevent requests to recognised third-party advertising networks.

### AI Overview Removal

Enable **Hide AI Overviews** to hide recognised AI-generated summaries on supported Google Search pages.

Other Google AI services and ordinary search results remain unaffected by design.

### Sponsored Search Results

Enable **Organic results first** to reposition recognised sponsored search sections below organic results.

Original sponsored labels and links are preserved.

Refresh existing webpages after changing filtering preferences.

## Technical Architecture

WebLimit uses a modular, event-driven architecture that separates application logic, browser security, network filtering and user interface components.

```mermaid
flowchart TD

    A[Extension Popup] --> B[Service Worker]

    B --> C[Message Authorisation]
    B --> D[Input Validation]
    B --> E[Configuration Management]

    E --> F[Protected Local Storage]
    E --> G[Network Rule Manager]

    G --> H[Chrome Declarative Net Request API]

    I[Google Search Content Script] --> B

    B --> J[Restricted Display Preferences]

    J --> I

    I --> K[AI Overview Filtering]
    I --> L[Sponsored Result Repositioning]
```

### Architectural Principles

- Separation of concerns.
- Single responsibility principle.
- Modular application design.
- Principle of least privilege.
- Defence in depth.
- Data minimisation.
- Immutable configuration updates.
- Event-driven processing.
- Maintainability and extensibility.
- Accessible interface design.

## Project Structure

```text
WebLimit/
├── manifest.json
│
├── background/
│   ├── service-worker.js
│   └── rule-manager.js
│
├── shared/
│   └── core.js
│
├── content/
│   ├── google-search.js
│   └── google-search.css
│
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
│
├── tests/
│   └── security.test.cjs
│
├── .github/
│   └── workflows/
│       └── security.yml
│
├── .gitignore
├── SECURITY.md
├── PRIVACY.md
└── README.md
```

## Technologies

| Technology | Purpose |
|------------|---------|
| JavaScript | Application logic and browser integration |
| HTML5 | Extension interface |
| CSS3 | Responsive and accessible styling |
| Chrome Manifest V3 | Extension configuration and security |
| Declarative Net Request API | Browser-managed network filtering |
| Chrome Storage API | Persistent local configuration |
| Chrome Runtime API | Internal extension communication |
| MutationObserver | Dynamic search-result processing |
| Node.js Test Runner | Automated security and functional testing |
| GitHub Actions | Continuous integration |

## Testing

WebLimit includes automated tests covering:

- Manifest configuration.
- Browser permission restrictions.
- Content Security Policy.
- Domain normalisation.
- Invalid and malformed inputs.
- Internationalised domain names.
- Stored configuration validation.
- Message sender authorisation.
- Role-based access control.
- Blocklist confidentiality within the message interface.
- Immutable settings updates.
- Duplicate domain detection.
- Network rule generation.
- Independent filtering preferences.

Run the automated test suite:

```bash
node --test tests/security.test.cjs
```

Validate JavaScript syntax:

```bash
find background shared content popup tests \
  -type f \
  \( -name "*.js" -o -name "*.cjs" \) \
  -exec node --check {} \;
```

GitHub Actions automatically performs syntax validation and automated testing on pushes and pull requests.

## Current Limitations

WebLimit is under active development and has not undergone an independent security audit.

- Advertisement blocking uses a curated list of advertising domains rather than a comprehensive filtering database.
- First-party advertisements and empty advertising containers may remain visible.
- YouTube video advertisement blocking is not currently implemented.
- AI Overview filtering depends on Google's internal webpage structure.
- Sponsored result repositioning supports recognised Google Search containers.
- Google Search filtering supports selected regional domains.
- Website blocking can be bypassed by disabling or uninstalling the extension.
- Website blocking is restricted to supported browser requests and does not operate as a system-wide firewall.
- Local extension storage is not an encrypted vault.
- Live browser integration testing is required before a production release.

WebLimit is not an antivirus, VPN, firewall or comprehensive cybersecurity solution.

## Roadmap

- [x] Persistent website blocking.
- [x] Subdomain blocking.
- [x] Network-level advertisement blocking.
- [x] Google AI Overview filtering.
- [x] Sponsored result repositioning.
- [x] Independent filtering preferences.
- [x] Restricted browser permissions.
- [x] Local storage access restrictions.
- [x] Automated test suite.
- [x] Continuous integration configuration.
- [ ] Comprehensive advertisement filter lists.
- [ ] Website-specific filtering preferences.
- [ ] Blocklist import and export.
- [ ] Configurable website blocking schedules.
- [ ] Extended international Google Search support.
- [ ] Firefox compatibility.
- [ ] Microsoft Edge compatibility testing.
- [ ] Automated browser integration testing.
- [ ] Independent security review.
- [ ] Chrome Web Store release.

## Contributing

Contributions that improve WebLimit's functionality, security, privacy, accessibility or maintainability are welcome.

When contributing:

1. Fork the repository.
2. Create a dedicated feature or bug-fix branch.
3. Follow the existing modular architecture.
4. Include appropriate documentation and tests.
5. Run the automated test suite.
6. Submit a pull request describing the changes.

Contributions introducing unnecessary permissions, invasive tracking, remote executable code or undisclosed data collection will not be accepted.

Security vulnerabilities should be reported privately according to the [Security Policy](SECURITY.md).

## Development Philosophy

WebLimit is built around the belief that users should maintain control over their own browsing environment without sacrificing privacy or security.

The project prioritises:

- User autonomy over platform-driven recommendations.
- Privacy over unnecessary data collection.
- Security over unnecessary functionality.
- Organic information over advertising prominence.
- Accessibility over interface complexity.
- Transparency over hidden behaviour.

## Disclaimer

WebLimit is an independent project and is not affiliated with, endorsed by or sponsored by Google, Chromium or any advertising provider.

Website structures and browser APIs may change over time, affecting filtering functionality.

The software is currently provided as a development project without a guarantee of uninterrupted functionality or complete protection against security threats.

## Licence

A software licence has not yet been selected.

---

**WebLimit — Your web. Your limits.**

Privacy. Security. Simplicity. Control.
