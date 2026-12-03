export interface ConstitutionArticle {
  id: string;
  part: string;
  articleNumber: string;
  title: string;
  text: string;
  clauses?: string[];
  significance: string;
}

export const CONSTITUTION_PREAMBLE = {
  heading: 'PREAMBLE',
  text: 'WE, THE PEOPLE OF INDIA, having solemnly resolved to constitute India into a SOVEREIGN SOCIALIST SECULAR DEMOCRATIC REPUBLIC and to secure to all its citizens: JUSTICE, social, economic and political; LIBERTY of thought, expression, belief, faith and worship; EQUALITY of status and of opportunity; and to promote among them all FRATERNITY assuring the dignity of the individual and the unity and integrity of the Nation.',
};

export const CONSTITUTION_ARTICLES: ConstitutionArticle[] = [
  {
    id: 'art-14',
    part: 'PART III — FUNDAMENTAL RIGHTS',
    articleNumber: 'Article 14',
    title: 'Equality before law',
    text: 'The State shall not deny to any person equality before the law or the equal protection of the laws within the territory of India.',
    significance: 'Foundation of Rule of Law & Equal Justice',
  },
  {
    id: 'art-19',
    part: 'PART III — FUNDAMENTAL RIGHTS',
    articleNumber: 'Article 19',
    title: 'Protection of certain rights regarding freedom of speech, etc.',
    text: '(1) All citizens shall have the right—',
    clauses: [
      '(a) to freedom of speech and expression;',
      '(b) to assemble peaceably and without arms;',
      '(c) to form associations or unions;',
      '(d) to move freely throughout the territory of India;',
      '(e) to reside and settle in any part of the territory of India; and',
      '(g) to practise any profession, or to carry on any occupation, trade or business.',
    ],
    significance: 'Cornerstone of Democratic Liberty & Advocacy',
  },
  {
    id: 'art-21',
    part: 'PART III — FUNDAMENTAL RIGHTS',
    articleNumber: 'Article 21',
    title: 'Protection of life and personal liberty',
    text: 'No person shall be deprived of his life or personal liberty except according to procedure established by law.',
    significance: 'Guarantee of Due Process & Human Dignity',
  },
  {
    id: 'art-32',
    part: 'PART III — FUNDAMENTAL RIGHTS',
    articleNumber: 'Article 32',
    title: 'Remedies for enforcement of rights conferred by this Part',
    text: '(1) The right to move the Supreme Court by appropriate proceedings for the enforcement of the rights conferred by this Part is guaranteed. (2) The Supreme Court shall have power to issue directions or orders or writs, including writs in the nature of habeas corpus, mandamus, prohibition, quo warranto and certiorari, whichever may be appropriate, for the enforcement of any of the rights conferred by this Part.',
    significance: 'Heart and Soul of the Constitution',
  },
];

/**
 * Authentic words and short phrases drawn directly from the Preamble and
 * Articles 14, 19, 21, and 32 of the Constitution of India.
 */
export const FALLING_CONSTITUTION_PHRASES: string[] = [
  'WE, THE PEOPLE OF INDIA',
  'SOVEREIGN',
  'SOCIALIST',
  'SECULAR',
  'DEMOCRATIC REPUBLIC',
  'JUSTICE',
  'SOCIAL, ECONOMIC AND POLITICAL',
  'LIBERTY OF THOUGHT',
  'EXPRESSION, BELIEF, FAITH',
  'EQUALITY OF STATUS',
  'EQUALITY OF OPPORTUNITY',
  'FRATERNITY',
  'DIGNITY OF THE INDIVIDUAL',
  'UNITY AND INTEGRITY OF THE NATION',
  'ARTICLE 14',
  'EQUALITY BEFORE LAW',
  'EQUAL PROTECTION OF THE LAWS',
  'TERRITORY OF INDIA',
  'ARTICLE 19',
  'FREEDOM OF SPEECH AND EXPRESSION',
  'ASSEMBLE PEACEABLY',
  'WITHOUT ARMS',
  'ASSOCIATIONS OR UNIONS',
  'MOVE FREELY',
  'PRACTISE ANY PROFESSION',
  'ARTICLE 21',
  'PROTECTION OF LIFE',
  'PERSONAL LIBERTY',
  'PROCEDURE ESTABLISHED BY LAW',
  'ARTICLE 32',
  'REMEDIES FOR ENFORCEMENT OF RIGHTS',
  'SUPREME COURT',
  'HABEAS CORPUS',
  'MANDAMUS',
  'PROHIBITION',
  'QUO WARRANTO',
  'CERTIORARI',
  'PART III — FUNDAMENTAL RIGHTS',
];
