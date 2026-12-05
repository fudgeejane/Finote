import ContactSection from "../../components/pages/ContactSection";
import useSeo from "../../hooks/useSeo";

export default function ContactPage() {
    useSeo({
        title: "Contact Finote",
        description: "Get in touch with the Finote team for help, questions, or feedback.",
        canonicalPath: "/contact",
    });

    return <ContactSection headingLevel="h1" />;
}
