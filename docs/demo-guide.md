# SafeRoute Project Demonstration Guide

## 1. Three-Minute Walkthrough Plan

| Time Window | Flow to Demonstrate | Key Takeaway |
| --- | --- | --- |
| `0:00 – 0:30` | Introduce the emergency coordination problem on the Home screen, highlighting the visible disclaimer, area selector, and sourced alerts. | Clear public-safety problem and transparent provenance. |
| `0:30 – 1:00` | Open the Map and Find Help screens to display verified support points, official closure zones, timestamps, and unconfirmed-status warnings. | Actionable information without false facility or safety guarantees. |
| `1:00 – 1:40` | Submit a sample hazard report via `/report` (showing consent notice, approximate pin selection, and generated `SR-XXXXXX` Pending review receipt). | Community input is never treated as confirmed fact on arrival. |
| `1:40 – 2:20` | Sign in to `/admin`, verify the pending report with a moderator note, inspect the Audit Log, and check the updated status on `/status`. | End-to-end moderation workflow and accountability trail. |
| `2:20 – 3:00` | Demonstrate closure-aware route suppression, the tile-outage fallback list, and privacy/retention controls on `/about`. | Honest engineering limits and responsible public-safety design. |

## 2. Project Summary Pitch

> "During emergencies, people often encounter scattered or unverified updates across social feeds and word of mouth. SafeRoute brings official alerts, verified help locations, and moderated community hazard reports into one mobile-friendly platform. Anyone can locate support, submit an approximate hazard report, and track its review status by ID. Our core design principle is trust: community submissions remain Pending review until checked by a moderator, every official notice displays its source and expiry time, and route suggestions suppress known closures without ever claiming guaranteed safety."

## 3. Frequently Asked Questions

- **How does SafeRoute differ from consumer mapping apps?**  
  SafeRoute focuses on sourced emergency notices, verified support facilities with status timestamps, report moderation, and transparent uncertainty rather than turn-by-turn speed optimization.
- **How are false or spam reports prevented?**  
  All public submissions default to `pending`, are rate-limited, strip camera metadata, hide unmoderated photos from public view, and require moderator verification before appearing on verified layers.
- **Where does the pilot data come from?**  
  The default dataset is clearly tagged as demonstration sample data for the Riverside District pilot scenario; administrators manage alerts and help points with explicit source attribution.
- **Can SafeRoute guarantee a safe route?**  
  No. SafeRoute explicitly states that it is an informational support tool and defers to official evacuation instructions and local emergency responders.
- **What happens if map tiles or internet connectivity fail?**  
  The map interface automatically falls back to an accessible list of verified alerts, help points, and hazards with clear error messaging, and a PWA manifest is included for future offline caching of static guidance.
