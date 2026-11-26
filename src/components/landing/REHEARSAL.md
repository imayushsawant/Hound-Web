# Hound landing product tour

Reference: Stageshow `dark-hero` for dark surface depth and a full-width product focal point. Linear's public landing page informed the typography and section rhythm. Hound branding, product text, and functionality are original to this project.

The user requested actual working product components, so this uses the existing Workspace and form components instead of reproducing them with illustration-kit parts. No scripted cursor or autoplay sequence is present.

Interaction: open Add application in the dashboard, enter a company and role, submit, then inspect Applications below. Both counts increase and both tables contain the new record. Close the dialog and navigate to the lower section using the landing navigation. Refresh resets the tour without touching account data.

Verified in the browser: desktop hero and application section, 390 × 844 mobile hero and product layout, form submission, shared counts, the new row in both views, and reset on fresh navigation. The temporary mobile viewport was restored.

Checks: TypeScript, 13 unit tests, and the final production build passed.

Not checked: live Clerk sign-in without application keys; R2 uploads and Neon writes (not part of the public tour). Stageshow film/gate was not run; this is a live interactive component rather than a choreographed animation, verified through the supported browser tools.
