# Firebase integration handoff for Antigravity
Repository: C:\Github_repos\fyleas.github.io
Site: https://fyleas.github.io/
Active Firebase project: fyleas4 (NOT fyleas-f69d1).
Spark free plan; Firestore (default) exists. Current rules deny all client reads/writes. Authorized domain fyleas.github.io confirmed. Google provider setup attempted; verify enabled. No Firebase Auth users yet.

## Immediate task
1. Inspect git status and existing deployment workflow; do not overwrite unrelated changes.
2. Inspect temp/firebase-auth-test.html. Firebase web configuration supplied by console is in the file. Verify both gstatic SDK URLs (13.4.0) actually load, and if necessary use an official available matching SDK version. The ChatGPT embedded preview failed to fetch the app module; that is not proof of failure on the real domain.
3. Publish the isolated test page at https://fyleas.github.io/firebase-auth-test.html using the repository's normal GitHub Pages deployment process (copy to appropriate published root). Respect existing CI/CD and avoid unnecessary deployments. Do not modify the main website or navigation for this test.
4. User opens the published page, signs in with the intended Google administrator account, then retrieves UID from Firebase Authentication > Users. Do not request passwords, private keys or service account credentials.
5. Keep Firestore deny-all until access requirements and exact collections are agreed. Google sign-in alone must NOT grant administrator rights. Use explicit administrator UID allowlist or securely provisioned custom claims; rules must restrict writes and private reads. Do not enable billing, test mode, or public writes.
6. Verify real-domain sign-in, sign-out, errors and UID display. Report the URL and outcome. Remove the temporary public test page once no longer needed, using normal deployment.
7. For actual integration, inspect existing site architecture and data needs before designing collections and rules. Avoid rewriting the existing static site or adding Firebase calls to every page without need. Preserve Spark plan.

No deployment has been performed by ChatGPT. No rules changed. The user must perform the interactive Google login.