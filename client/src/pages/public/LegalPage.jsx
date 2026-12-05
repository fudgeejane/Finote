import { Navigate } from "react-router-dom";
import Styling from "../../components/theme/Styling";
import LegalPolicy from "../../components/legal/LegalPolicy";
import { legalLastUpdated, privacySections, terms } from "../../data/legalContent";
import useSeo from "../../hooks/useSeo";

const policies = {
  terms: {
    title: "Terms of Service",
    description: "Guidelines for using Finote responsibly, protecting your account, and understanding service availability.",
    entries: terms,
  },
  privacy: {
    title: "Privacy Policy",
    description: "Information about Finote's data practices, including collection, use, storage, sharing, and user choices.",
    entries: privacySections,
  },
};

export default function LegalPage({ policy: policyKey }) {
  const styles = Styling();
  const policy = policies[policyKey];
  useSeo({
    title: policy ? `${policy.title} | Finote` : "Finote",
    description: policy?.description || "Legal information for Finote.",
    canonicalPath: policyKey === "terms" ? "/terms-of-service" : "/privacy-policy",
  });
  if (!policy) return <Navigate to="/" replace />;

  return (
    <article className={`mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:py-16 ${styles.primaryText}`}>
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{policy.title}</h1>
        <p className={`mt-3 text-base leading-7 ${styles.secondaryText}`}>{policy.description}</p>
      </header>
      <div className={``}>
        <LegalPolicy policy={{ ...policy, lastUpdated: legalLastUpdated }} />
      </div>
    </article>
  );
}
