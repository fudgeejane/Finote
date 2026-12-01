import Styling from "../../theme/Styling";

const QUOTES = [
    ["Small steps every day add up to big results.", "Unknown"],
    ["The secret of getting ahead is getting started.", "Mark Twain"],
    ["Success is the sum of small efforts, repeated day in and day out.", "Robert Collier"],
    ["Learning is not attained by chance; it must be sought for with ardor.", "Abigail Adams"],
];

export default function MotivationalQuote({ sessionId = "" }) {
    const styles = Styling();
    const index = [...String(sessionId)].reduce((sum, character) => sum + character.charCodeAt(0), 0) % QUOTES.length;
    const [quote, author] = QUOTES[index];
    return <figure className={`border-l-2 border-blue-500/50 py-1 pl-4 ${styles.secondaryText}`}><blockquote className="text-sm italic">“{quote}”</blockquote><figcaption className="mt-1 text-xs">— {author}</figcaption></figure>;
}
