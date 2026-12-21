/**
 * Personal information, stored once and reused by the pages, the recruiter dialog and the terminal.
 *
 * Fields wrapped in `sample(...)` are placeholders. They render with a visible "Sample" label.
 * Replace each with `real(...)` once the owner supplies the wording.
 */

export interface Field<T> {
  value: T;
  sample: boolean;
}

const sample = <T>(value: T): Field<T> => ({ value, sample: true });
const real = <T>(value: T): Field<T> => ({ value, sample: false });

export interface Profile {
  firstName: string;
  lastName: string;
  role: Field<string>;
  intro: Field<string>;
  currentGoal: Field<string>;
  skills: Field<string[]>;
  education: Field<string>;
  whoami: Field<string>;
  funFact: Field<string>;
  /** Leave a link undefined until there is a real destination; it is then left out of the page. */
  links: {
    email?: string;
    github?: string;
    linkedin?: string;
  };
  /** Path under /public. Undefined until the PDF is supplied. */
  resumePdf?: string;
  /** The hero's one-line subtitle, as the owner approved it. */
  tagline: string;
}

export const profile: Profile = {
  firstName: real('Othman').value,
  lastName: real('Nagifi').value,
  tagline: 'Software engineer in Ottawa, Canada.',
  role: real('Computer science student with three internships at Nokia'),
  intro: real(
    'Across three internships at Nokia, I went from figuring out why a deployment failed to owning one myself, then working on how to keep services running through a change.',
  ),
  currentGoal: sample('The role you want next, and when you can start.'),
  skills: real(['Go', 'Java', 'Python', 'Kubernetes', 'Helm', 'Jenkins', 'Linux']),
  education: real(
    'BSc in Computer Science, University of Ottawa (third year as of December 2026). Dean’s Honour List.',
  ),
  whoami: real(
    'Othman Nagifi. Computer science student at the University of Ottawa. Three internships at Nokia, from CI/CD pipelines to TLS certificates on Kubernetes.',
  ),
  funFact: sample('A harmless fun fact you are happy for anyone to read.'),
  /* Contact links stay out until the owner chooses which to publish. */
  links: {},
  /* A public copy: the owner's resume without the phone number. */
  resumePdf: '/resume/Othman_Nagifi_Resume.pdf',
};

export const fullName = `${profile.firstName} ${profile.lastName}`;
