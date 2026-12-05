import Styling from "../theme/Styling";

export default function LegalPolicy({ policy }) {
  const theme = Styling();

  return (
    <div>
      {policy.lastUpdated && (
        <p className={`mb-6 text-xs ${theme.secondaryText}`}>
          Last updated {policy.lastUpdated}
        </p>
      )}
      <ol className="m-0 grid list-decimal gap-[22px] pl-[22px]">
        {policy.entries.map(({ title, paragraphs }) => (
          <li className="pl-1" key={title}>
            <h3 className={`mb-[7px] text-[15px] font-semibold ${theme.primaryText}`}>{title}</h3>
            {paragraphs.map((paragraph, index) => (
              <p className={`mt-1.5 text-sm leading-[1.7] ${theme.secondaryText}`} key={`${title}-${index}`}>
                {paragraph}
              </p>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}
