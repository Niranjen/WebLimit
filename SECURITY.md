# WebLimit Security Policy

## Supported Versions

| Version | Support |
|---------|---------|
| 2.x | Current development version |

## Security Architecture

WebLimit follows the principle of least privilege.

Security measures include:

- Restricted browser permissions.
- Google Search-only content script injection.
- Isolated JavaScript execution.
- Strict message sender validation.
- Role-based message authorisation.
- Domain and configuration validation.
- Restricted local storage access.
- Explicit Content Security Policy.
- Browser-managed network blocking.
- No remote executable code.
- No runtime third-party dependencies.
- No external backend.
- No analytics or telemetry.

## Vulnerability Reporting

Please report suspected vulnerabilities through
GitHub's private vulnerability reporting feature,
when enabled.

Reports should include:

- The affected version.
- A description of the vulnerability.
- Reproduction instructions.
- The potential security impact.
- Relevant non-sensitive diagnostic information.

Do not include passwords, credentials, private keys,
personal blocklists or private browsing information.

## Distribution Security

Official releases should be obtained from the
maintainer's verified distribution channels.

Modified third-party copies may contain different
functionality or malicious code.

## Security Limitations

WebLimit is not an antivirus, operating system firewall,
VPN or complete endpoint protection solution.

It cannot protect against all browser vulnerabilities,
malicious extensions, compromised operating systems
or compromised software distribution channels.

Automated tests do not constitute an independent
security audit.

## Responsible Disclosure

Security research must respect user privacy and must
not involve unauthorised access to devices, accounts
or personal information.