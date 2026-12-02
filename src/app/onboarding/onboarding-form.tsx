"use client";

import { useActionState } from "react";
import { CountrySelect } from "@/components/application-fields";
import { roleFamilies, type OnboardingState } from "@/lib/onboarding";

export function OnboardingForm({
  completeOnboarding,
  countries,
}: {
  completeOnboarding: (
    previous: OnboardingState,
    data: FormData,
  ) => Promise<OnboardingState>;
  countries: readonly string[];
}) {
  const [state, submit, pending] = useActionState(completeOnboarding, {
    attempt: 0,
  });

  return (
    <form action={submit}>
      <label>
        Which country should we show cities for first?
        <CountrySelect
          key={state.attempt}
          defaultValue={state.country}
          countries={countries}
          required
        />
      </label>
      <fieldset key={state.attempt} aria-describedby="role-family-description">
        <legend>
          What kind of work are you looking for? <span>Optional</span>
        </legend>
        <p id="role-family-description">
          Choose any that fit. Your answers help us understand who uses Hound.
        </p>
        <div className="onboarding-role-options">
          {roleFamilies.map(({ value, label }) => (
            <label key={value}>
              <input
                type="checkbox"
                name="roleFamilies"
                value={value}
                defaultChecked={state.roles?.includes(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && (
        <p className="onboarding-error" role="alert">
          {state.error}
        </p>
      )}
      <div className="onboarding-actions">
        <button className="button primary" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Continue to Hound"}
        </button>
        <button
          className="text-button"
          name="intent"
          value="skip"
          type="submit"
          disabled={pending}
        >
          Skip question
        </button>
      </div>
    </form>
  );
}
