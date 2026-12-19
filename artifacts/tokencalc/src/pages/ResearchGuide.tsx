import { ArticleTools } from "@/components/ArticleCosts";
import { Link } from "wouter";
import { guides } from "@/lib/guides";
import { PricingArticle, Section, GuideFaq } from "./BlogPricingGuides";
import NotFound from "./not-found";

export default function ResearchGuide({ slug }: { slug: string }) {
  const guide = guides.find(item => item.slug === slug);
  if (!guide) return <NotFound />;
  const { title, seoTitle, description, intro, date, sections, faq, links } = guide;
  return (
    <PricingArticle {...{ slug, title, seoTitle, description, intro }} published={date}>
      {sections.map(section => (
        <Section key={section.title} title={section.title}>
          {section.paragraphs.map(text => <p key={text}>{text}</p>)}
          {section.code && <pre className="overflow-auto rounded-lg bg-muted p-4 text-sm" tabIndex={0}>
            <code>{section.code}</code>
          </pre>}
        </Section>
      ))}
      <ArticleTools omit={links.map(([, path]) => path)} />
      <GuideFaq questions={faq} />
      <Section title="Tools and references">
        <ul className="list-disc space-y-2 pl-5 text-primary underline underline-offset-4">
          {links.map(([label, href]) => (
            <li key={href}>{href.startsWith("/") ? <Link href={href}>{label}</Link> :
              <a href={href}>{label}</a>}</li>
          ))}
        </ul>
      </Section>
    </PricingArticle>
  );
}
