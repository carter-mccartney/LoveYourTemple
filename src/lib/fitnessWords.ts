// Strength for the workout: Bible verses (KJV, word for word from the app's bundled text) and
// encouragement from pastors and authors. The pastor and author lines are paraphrased in our own
// words from the source named (tap the link to read the original); they aren't exact quotes.
export interface Word {
  text: string;
  who: string;
  /** Bible reference, for verses. */
  ref?: string;
  /** Where a paraphrase comes from. */
  source?: string;
  link?: string;
}

export const FITNESS_WORDS: Word[] = [
  { text: "Know ye not that they which run in a race run all, but one receiveth the prize? So run, that ye may obtain. And every man that striveth for the mastery is temperate in all things. Now they do it to obtain a corruptible crown; but we an incorruptible.", who: "1 Corinthians 9:24-25 (KJV)", ref: "1 Corinthians 9:24-25" },
  { text: "I therefore so run, not as uncertainly; so fight I, not as one that beateth the air: But I keep under my body, and bring it into subjection: lest that by any means, when I have preached to others, I myself should be a castaway.", who: "1 Corinthians 9:26-27 (KJV)", ref: "1 Corinthians 9:26-27" },
  { text: "What? know ye not that your body is the temple of the Holy Ghost which is in you, which ye have of God, and ye are not your own? For ye are bought with a price: therefore glorify God in your body, and in your spirit, which are God’s.", who: "1 Corinthians 6:19-20 (KJV)", ref: "1 Corinthians 6:19-20" },
  { text: "But they that wait upon the Lord shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.", who: "Isaiah 40:31 (KJV)", ref: "Isaiah 40:31" },
  { text: "I can do all things through Christ which strengtheneth me.", who: "Philippians 4:13 (KJV)", ref: "Philippians 4:13" },
  { text: "I have fought a good fight, I have finished my course, I have kept the faith…", who: "2 Timothy 4:7 (KJV)", ref: "2 Timothy 4:7" },
  { text: "Wherefore seeing we also are compassed about with so great a cloud of witnesses, let us lay aside every weight, and the sin which doth so easily beset us, and let us run with patience the race that is set before us…", who: "Hebrews 12:1 (KJV)", ref: "Hebrews 12:1" },
  { text: "Now no chastening for the present seemeth to be joyous, but grievous: nevertheless afterward it yieldeth the peaceable fruit of righteousness unto them which are exercised thereby.", who: "Hebrews 12:11 (KJV)", ref: "Hebrews 12:11" },
  { text: "And let us not be weary in well doing: for in due season we shall reap, if we faint not.", who: "Galatians 6:9 (KJV)", ref: "Galatians 6:9" },
  { text: "For bodily exercise profiteth little: but godliness is profitable unto all things, having promise of the life that now is, and of that which is to come.", who: "1 Timothy 4:8 (KJV)", ref: "1 Timothy 4:8" },
  { text: "She girdeth her loins with strength, and strengtheneth her arms.", who: "Proverbs 31:17 (KJV)", ref: "Proverbs 31:17" },
  { text: "If thou faint in the day of adversity, thy strength is small.", who: "Proverbs 24:10 (KJV)", ref: "Proverbs 24:10" },
  { text: "And whatsoever ye do, do it heartily, as to the Lord, and not unto men…", who: "Colossians 3:23 (KJV)", ref: "Colossians 3:23" },
  { text: "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the Lord thy God is with thee whithersoever thou goest.", who: "Joshua 1:9 (KJV)", ref: "Joshua 1:9" },
  { text: "…for the joy of the Lord is your strength.", who: "Nehemiah 8:10 (KJV)", ref: "Nehemiah 8:10" },
  { text: "It is God that girdeth me with strength, and maketh my way perfect.", who: "Psalm 18:32 (KJV)", ref: "Psalm 18:32" },
  { text: "He teacheth my hands to war, so that a bow of steel is broken by mine arms.", who: "Psalm 18:34 (KJV)", ref: "Psalm 18:34" },
  { text: "The Lord is my strength and my shield; my heart trusted in him, and I am helped: therefore my heart greatly rejoiceth; and with my song will I praise him.", who: "Psalm 28:7 (KJV)", ref: "Psalm 28:7" },
  { text: "My flesh and my heart faileth: but God is the strength of my heart, and my portion for ever.", who: "Psalm 73:26 (KJV)", ref: "Psalm 73:26" },
  { text: "And he said unto me, My grace is sufficient for thee: for my strength is made perfect in weakness. Most gladly therefore will I rather glory in my infirmities, that the power of Christ may rest upon me.", who: "2 Corinthians 12:9 (KJV)", ref: "2 Corinthians 12:9" },
  { text: "Whatsoever thy hand findeth to do, do it with thy might; for there is no work, nor device, nor knowledge, nor wisdom, in the grave, whither thou goest.", who: "Ecclesiastes 9:10 (KJV)", ref: "Ecclesiastes 9:10" },
  { text: "Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.", who: "Isaiah 41:10 (KJV)", ref: "Isaiah 41:10" },
  { text: "Blessed is the man that endureth temptation: for when he is tried, he shall receive the crown of life, which the Lord hath promised to them that love him.", who: "James 1:12 (KJV)", ref: "James 1:12" },
  { text: "And not only so, but we glory in tribulations also: knowing that tribulation worketh patience; And patience, experience; and experience, hope…", who: "Romans 5:3-4 (KJV)", ref: "Romans 5:3-4" },
  { text: "He giveth power to the faint; and to them that have no might he increaseth strength.", who: "Isaiah 40:29 (KJV)", ref: "Isaiah 40:29" },
  { text: "Brethren, I count not myself to have apprehended: but this one thing I do, forgetting those things which are behind, and reaching forth unto those things which are before, I press toward the mark for the prize of the high calling of God in Christ Jesus.", who: "Philippians 3:13-14 (KJV)", ref: "Philippians 3:13-14" },
  { text: "Whether therefore ye eat, or drink, or whatsoever ye do, do all to the glory of God.", who: "1 Corinthians 10:31 (KJV)", ref: "1 Corinthians 10:31" },
  { text: "Blessed be the Lord my strength, which teacheth my hands to war, and my fingers to fight…", who: "Psalm 144:1 (KJV)", ref: "Psalm 144:1" },
  { text: "Courage isn't just one virtue among many. It's the form every virtue takes when it's tested.", who: "C.S. Lewis (in our words)", source: "The Screwtape Letters, Letter XXIX" },
  { text: "Often the way to really get a quality is to start behaving as if you already had it.", who: "C.S. Lewis (in our words)", source: "Mere Christianity, Book IV, ch. 7" },
  { text: "Grace isn't only unearned forgiveness. It's God's power to go beyond your natural ability.", who: "John Bevere (in our words)", source: "Devotional on grace", link: "https://www.biblegateway.com/learn/voices/grace-beyond-ability/" },
  { text: "Finishing well matters more than starting well. Keep going to the end.", who: "John Bevere (in our words)", source: "Relentless (2011)", link: "https://www.cfaith.com/when-you-re-ready-to-throw-in-the-towel" },
  { text: "Arm yourself before the hard part comes (1 Peter 4:1). The struggle is certain, so treat it as an opportunity.", who: "John Bevere (in our words)", source: "Relentless (2011)", link: "https://mycharisma.com/spiritual-warfare/armed-for-the-assauit/" },
  { text: "Daily habits like time in Scripture are anchors that keep you steady through hard battles.", who: "Charlie Kirk (in our words)", source: "Interview at Turning Point headquarters (Aug 2025)", link: "https://www.ksl.com/article/51373510/what-charlie-kirk-told-me-about-his-faith-and-legacy" },
];

/** The same word all day, a new one tomorrow. */
export function wordOfTheDay(d = new Date()): Word {
  const day = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  return FITNESS_WORDS[((day % FITNESS_WORDS.length) + FITNESS_WORDS.length) % FITNESS_WORDS.length];
}

/** As it goes into a message: “text” — who. */
export const wordLine = (w: Word) => `“${w.text}” — ${w.who}`;

/** Quick notes for push-ups and workouts (or write your own). */
export const FITNESS_PRESETS = [
  "Get your next set in! 💪",
  "Proud of you — keep stacking those reps.",
  "Workout together today?",
  "Your body is a temple. Honor God with it today.",
  "Don't quit now. Finish the day strong!",
  "Praying for strength for you today.",
];
