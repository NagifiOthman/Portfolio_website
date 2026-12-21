import { describe, expect, it } from 'vitest';
import { careerMilestones, groupPositions, type TermData } from '../../src/data/career';

const term = (id: string, data: Partial<TermData> & Pick<TermData, 'order'>) => ({
  id,
  data: {
    role: 'Automation Engineer Intern',
    organization: 'Nokia',
    team: 'NDR',
    start: new Date('2026-01-01'),
    end: new Date('2026-08-01'),
    story: 'from-failing-pipelines-to-owning-my-first-rollout',
    sample: false,
    ...data,
  },
});

const entries = [
  term('nsp', {
    order: 3,
    role: 'Software Developer Intern',
    team: 'NSP',
    start: new Date('2026-09-01'),
    end: new Date('2027-01-01'),
    story: 'the-certificate-renewed',
  }),
  term('ndr-2', { order: 2, term: 'Next four months' }),
  term('ndr-1', { order: 1, term: 'First four months' }),
];

describe('groupPositions', () => {
  it('keeps two terms of one position together, in career order', () => {
    const positions = groupPositions(entries);
    expect(positions.map((p) => p.role)).toEqual([
      'Automation Engineer Intern',
      'Software Developer Intern',
    ]);
    expect(positions[0]!.terms.map((t) => t.id)).toEqual(['ndr-1', 'ndr-2']);
  });

  it('links each position to the post that tells its story', () => {
    expect(groupPositions(entries).map((p) => p.story)).toEqual([
      'from-failing-pipelines-to-owning-my-first-rollout',
      'the-certificate-renewed',
    ]);
  });

  it('splits positions with different titles or dates', () => {
    const later = term('later', { order: 4, start: new Date('2027-05-01'), end: undefined });
    expect(groupPositions([...entries, later])).toHaveLength(3);
  });
});

describe('careerMilestones', () => {
  it('lists each position once, newest first, without finishes still ahead', () => {
    expect(careerMilestones(entries, new Date('2026-12-21'))).toEqual([
      { date: '2026-09', text: 'Started as Software Developer Intern at Nokia NSP' },
      { date: '2026-08', text: 'Finished as Automation Engineer Intern at Nokia NDR' },
      { date: '2026-01', text: 'Started as Automation Engineer Intern at Nokia NDR' },
    ]);
  });

  it('adds the finish once its date has passed', () => {
    const log = careerMilestones(entries, new Date('2027-02-01'));
    expect(log[0]).toEqual({
      date: '2027-01',
      text: 'Finished as Software Developer Intern at Nokia NSP',
    });
  });

  it('marks sample records', () => {
    const [first] = careerMilestones(
      [term('x', { order: 1, sample: true })],
      new Date('2027-01-01'),
    );
    expect(first!.text).toContain('(sample)');
  });
});
