// Schema.org structured data (JSON-LD) for ramiz.studio.
// Invisible to visitors; read by search engines and AI tools.
// Rendered once in the root layout, so it appears on every page.

const SITE_URL = "https://www.ramiz.studio";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: "Ramiz Rahman",
      alternateName: ["Ramiz", "ramiz", "ramiz rahman", "Ramiz R"],
      givenName: "Ramiz",
      familyName: "Rahman",
      url: SITE_URL,
      image: {
        "@type": "ImageObject",
        "@id": `${SITE_URL}/#photo`,
        url: `${SITE_URL}/ramiz-rahman.jpg`,
        caption: "Ramiz Rahman",
        width: 800,
        height: 800,
      },
      jobTitle: "Director, CodeDay Labs",
      description:
        "Ramiz Rahman is the Director of CodeDay Labs at CodeDay, a program that gives students " +
        "and early-career developers real-world engineering experience through mentored " +
        "open-source internships. He leads the program's strategy, operations, partnerships, " +
        "program design and organizational goals for work supported by the U.S. National Science " +
        "Foundation, the U.S. Department of Labor and Washington State workforce funding, " +
        "and built with the Washington State Board for Community and Technical Colleges. He designed SOSE+, " +
        "an advanced track where students find and propose what open-source projects need, and " +
        "CodeDay's Open-Source Internship model was named a 2026 Promising Practice by the " +
        "Community College Baccalaureate Association. He has spoken at PyCon APAC 2025 and SCaLE 23x. " +
        "Previously, he was Head of Product at the ed-tech company Edudigm, where he helped launch " +
        "STEMPowered, which brings hands-on robotics and AI learning to high school and college students.",
      worksFor: { "@id": `${SITE_URL}/#codeday` },
      knowsAbout: [
        // Leadership and running an organization
        "Executive leadership",
        "Leadership",
        "High-level strategy",
        "Strategic planning",
        "Organizational goals and OKRs",
        "Nonprofit management",
        "Operations management",
        "Program design and management",
        "Partnerships and business development",
        "Grant-funded programs",
        "Stakeholder management",
        "Team building and hiring",
        "Standard operating procedures (SOPs)",
        // Product and technology
        "Product management",
        "Software engineering",
        "Software architecture",
        "Research",
        "Open source",
        "Open-source program offices (OSPO)",
        // Domain
        "CodeDay Labs",
        "Open-source internships",
        "Experiential learning",
        "Workforce development",
        "Tech talent and hiring",
        "STEM education",
        "Computer science education",
      ],
      subjectOf: [
        { "@id": `${SITE_URL}/#talk-scale-23x` },
        { "@id": `${SITE_URL}/#talk-pycon-apac-2025` },
      ],
      sameAs: [
        "https://www.linkedin.com/in/ramizr/",
        "https://twitter.com/kramizr",
        "https://www.instagram.com/philonoistr/",
        "https://github.com/ramiz03",
        "https://socallinuxexpo.org/scale/speaker/ramiz-rahman",
        "https://pretalx.com/pycon-apac-2025/speaker/ZH3RZP/",
      ],
    },
    {
      "@type": "NGO",
      "@id": `${SITE_URL}/#codeday`,
      name: "CodeDay",
      alternateName: ["StudentRND", "SRND"],
      url: "https://www.codeday.org",
      subOrganization: { "@id": `${SITE_URL}/#codeday-labs` },
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#codeday-labs`,
      name: "CodeDay Labs",
      url: "https://labs.codeday.org",
      description:
        "CodeDay's internship-style program where students and early-career developers " +
        "contribute to open-source software under the guidance of industry mentors.",
      parentOrganization: { "@id": `${SITE_URL}/#codeday` },
      employee: { "@id": `${SITE_URL}/#person` },
      award: "Community College Baccalaureate Association 2026 Promising Practice (Open-Source Internships)",
      funder: [
        { "@type": "GovernmentOrganization", name: "U.S. National Science Foundation", url: "https://www.nsf.gov" },
        { "@type": "GovernmentOrganization", name: "U.S. Department of Labor", url: "https://www.dol.gov" },
        { "@type": "GovernmentOrganization", name: "Washington State Employment Security Department", url: "https://esd.wa.gov" },
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Ramiz Rahman",
      alternateName: ["ramiz", "ramiz rahman", "ramiz.studio"],
      inLanguage: "en",
      author: { "@id": `${SITE_URL}/#person` },
      publisher: { "@id": `${SITE_URL}/#person` },
    },
    {
      "@type": "CreativeWork",
      "@id": `${SITE_URL}/#talk-scale-23x`,
      name: "No Internship, No Problem: Using Open Source as Your First Real-World Job",
      description: "Conference talk by Ramiz Rahman at SCaLE 23x, the Southern California Linux Expo (2026).",
      url: "https://socallinuxexpo.org/scale/23x/presentations/no-internship-no-problem-using-open-source-your-first-real-world-job",
      author: { "@id": `${SITE_URL}/#person` },
      dateCreated: "2026-03",
      about: ["Open source", "Early-career developers", "Internships"],
    },
    {
      "@type": "CreativeWork",
      "@id": `${SITE_URL}/#talk-pycon-apac-2025`,
      name: "Win-Win Collaborations: Turning Open-Source Projects into Training Grounds for the Next Generation and how it can help early careers?",
      description: "Conference talk by Ramiz Rahman at PyCon APAC 2025, drawing on the CodeDay Labs model.",
      url: "https://pretalx.com/pycon-apac-2025/speaker/ZH3RZP/",
      author: { "@id": `${SITE_URL}/#person` },
      dateCreated: "2025-03-02",
      about: ["Open source", "CodeDay Labs", "Early-career developers"],
    },
  ],
};

export default function StructuredData() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
      }}
    />
  );
}
