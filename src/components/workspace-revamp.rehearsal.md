# Hound workspace UI rehearsal

The stageshow static-card example informed the restrained surfaces, aligned rows, and one primary focus. The implementation uses Hound's existing components and interactions.

Captured the overview, applications, interviews, companies, job boards, settings, and application detail at desktop width. Captured the application detail at 390px. Created the in-chat review from these actual rendered screens using sample data.

Review findings addressed
- Reduced metric padding and removed stretched empty panels.
- Increased secondary text contrast and size.
- Stacked round fields on narrow screens.
- Confirmed mobile navigation opens and closes.

Verified the existing round completion workflow, note persistence, and resume expansion in Chrome. Type checking and 16 tests passed.

The chat preview supports navigation between seven screens and host design annotations. Its controls use local sample data. The account-backed workspace remains the working application.

Animation and film gates do not apply to this static interface revision. Production authentication and cloud resume storage were outside this visual review.

## Collapsible navigation and workspace refresh

Captured the Stageshow static-card reference. Its inset selection, aligned rows, and distinct surface weights guided the live workspace. The overview gives the application count and interview schedule priority. At 390 px the cards stack, follow-ups stay visible, and the applications table pins its company column while the remaining columns scroll.

Reviewed expanded and collapsed desktop views, the mobile drawer, and the mobile overview, applications, and detail screens. Chrome checks covered preference persistence, active navigation, Escape and keyboard focus, reduced motion, filtering, application creation, and the public product tour. The tests used an isolated browser-local workspace with demo records. Clerk, Supabase, and R2 were outside the browser check.
