# Αγιορείτικο Προσκύνημα | Πακέτο ανασχεδιασμού
29 Νοεμβρίου 2026

Οδηγίες για Claude/Codex/προγραμματιστή: διάβασε πρώτα specifications/REDESIGN_SPECIFICATIONS.md, έπειτα checks/IMPLEMENTATION_CHECKLIST.md. Άνοιξε preview/DESIGN_REFERENCE.html σε browser. Η μακέτα είναι αυτόνομη οπτική αναφορά, ΟΧΙ αντικατάσταση του index.html. Ενδεικτικές φωτογραφίες έχουν αντιγραφεί από το ίδιο repository, χωρίς να έχει επιβεβαιωθεί η ταυτότητα των τοποθεσιών τους.

- styles/DESIGN_GUIDELINES.css: αισθητική βάση της μακέτας, όχι drop-in replacement.
- assets/svg/ornaments.svg: πρωτότυπα ενδεικτικά SVG, όχι ιστορικά τεκμήρια.
- assets/favicon/: αντίγραφα των υπαρχόντων favicon.
- assets/images/: πραγματικό υπάρχον υλικό.
- checks/: κριτήρια αποδοχής.
Μην κάνεις commit/push το temp. Μην διαγράψεις ή μετακινήσεις υφιστάμενο υλικό. Υλοποίησε σε ξεχωριστό branch, αφού εξετάσεις την τρέχουσα κατάσταση. Καμία αλλαγή στο main χωρίς έγκριση.
## Νέα πολυσέλιδη μακέτα (δεύτερη επέκταση)
Άνοιξε multipage/index.html για την πλήρη νεότερη μακέτα, με 49 σελίδες. Η αρχική preview/DESIGN_REFERENCE.html παραμένει ως παλαιότερη σχεδιαστική επιλογή. Οι σελίδες αναφέρονται στα πραγματικά assets του ίδιου repository. Μην μετακινήσεις τον φάκελο εκτός repo χωρίς αναπροσαρμογή paths.
Διάβασε specifications/MULTIPAGE_ARCHITECTURE.md και checks/MULTIPAGE_ACCEPTANCE.md. Οι προδιαγραφές αυτές υπερισχύουν των παλαιότερων όπου ο τοπικός κώδικας έχει ήδη εξελιχθεί. BUILD_REPORT.json: απογραφή και έλεγχος τοπικών assets. BROWSER_REPORT.json: αποτελέσματα όταν ολοκληρωθεί επιτυχώς το verify script. preview/screenshots/: λήψεις Edge της μακέτας.
Αναπαραγωγή μακέτας: από τη ρίζα του repo εκτέλεσε python temp/redesign/tools/build_multipage.py. Επαλήθευση: python temp/redesign/tools/verify_multipage.py (BeautifulSoup, Playwright, Microsoft Edge). Για χειροκίνητη προβολή μέσω HTTP: python -m http.server 8080 --bind 127.0.0.1 και άνοιγμα http://127.0.0.1:8080/temp/redesign/multipage/. Δεν απαιτείται για απλή τοπική περιήγηση. Μην κάνεις commit/push το temp. Η μακέτα είναι σχεδιαστική και λειτουργική αναφορά, όχι έτοιμο deploy. Διατήρησε παραγωγικό audio player, παλαιά anchors, SEO, sitemap/llms και όλες τις νεότερες διορθώσεις στην τελική μετάβαση.
