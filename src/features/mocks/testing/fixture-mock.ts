import { MockSchema, type Mock } from '@/content/schema';

/**
 * A small, original practice problem (a board game cafe's lending desk) that has one step of every
 * kind the logic and the runner tests need. It is test data: the real problems live in `content/mocks/`.
 */
export const FIXTURE_MOCK: Mock = MockSchema.parse({
  id: 'game-lending-desk',
  title: 'Board game cafe lending desk',
  summary: 'Design the system a board game cafe uses to lend its games to tables.',
  kind: 'system-design',
  minutes: 45,
  problem: [
    'A board game cafe keeps about 600 game titles on its shelves, with one to three physical copies of each.',
    'Staff at the desk hand a copy to a table and take it back when the table is done. Patrons can also look',
    'at their phones to see which games are free right now. On a busy Saturday evening up to 400 patrons are',
    'in the cafe at once.',
    '',
    'Design the lending desk system.',
  ].join('\n'),
  reference: [
    'One web service, one relational database, and a small cache in front of the availability list.',
    '',
    'The database holds titles, copies, loans, and patrons. Checking a copy out is a single conditional update',
    'on the copy (set it to lent only where it is still on the shelf), so two tablets can never lend the same',
    'copy. A return writes the loan end and a condition note, and a copy flagged as missing pieces stays off',
    'the list until staff clear it.',
    '',
    'Patrons read availability from the cache. A checkout or return clears that title from the cache, and a',
    'short expiry covers anything missed.',
  ].join('\n'),
  sources: [
    {
      title: 'Cache-aside pattern',
      url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside',
    },
  ],
  steps: [
    {
      id: 'needs',
      title: 'Functional requirements',
      body: 'A desk system can do a lot. Pick the three things it must do on day one, and leave the rest for later.',
      minutes: 5,
      hints: [
        'Follow one game from the shelf to a table and back to the shelf.',
        'Ask what staff cannot do their job without, and what a patron needs before walking to the desk.',
      ],
      rubric: [
        'Lists features without choosing, or picks extras such as loyalty points.',
        'Covers lending and returning, but misses either availability or damaged copies.',
        'Picks check out and return, availability, and damage flags, and says why the rest can wait.',
      ],
      exercise: {
        type: 'pick',
        prompt: 'Pick the 3 features the first version must have.',
        min: 3,
        max: 3,
        options: [
          {
            id: 'a',
            text: 'Check a game out to a table and check it back in',
            why: 'This is the whole point of the desk. Without it nothing else matters.',
            correct: true,
          },
          {
            id: 'b',
            text: 'Show which titles are free right now',
            why: 'Patrons choose a game before they walk up. A stale or missing list sends them to the desk for nothing.',
            correct: true,
          },
          {
            id: 'c',
            text: 'Flag a returned copy as damaged or missing pieces',
            why: 'A copy with lost pieces is worse than no copy. It has to stay off the list until staff fix it.',
            correct: true,
          },
          {
            id: 'd',
            text: 'Suggest games for a group of a given size',
            why: 'Nice to have, but staff already do this by talking to patrons, so it can wait.',
            correct: false,
          },
          {
            id: 'e',
            text: 'Sell games to patrons',
            why: 'Selling is a separate business with its own stock and payments. It is out of scope for a lending desk.',
            correct: false,
          },
          {
            id: 'f',
            text: 'Give loyalty points for each loan',
            why: 'It does not change how lending works, so it belongs in a later version.',
            correct: false,
          },
          {
            id: 'g',
            text: 'Let patrons book a table online',
            why: 'Table booking is a different system. The desk only lends games.',
            correct: false,
          },
          {
            id: 'h',
            text: 'Run tournament brackets',
            why: 'Events are a different product, with their own schedule and scoring.',
            correct: false,
          },
        ],
      },
    },
    {
      id: 'qualities',
      title: 'Non-functional requirements',
      body: 'Pick the qualities that shape this design, then put a number on each one you pick.',
      minutes: 5,
      hints: [
        'Think about what would go wrong in front of a queue of patrons on a Saturday night.',
        'A quality worth picking is one a number can be attached to, and one this cafe actually needs.',
      ],
      rubric: [
        'Names qualities with no numbers, or picks ones that a single cafe does not need.',
        'Picks the right qualities, but the numbers are vague or far off.',
        'Picks speed, uptime, and no double lending, with numbers a staff member would accept.',
      ],
      exercise: {
        type: 'targets',
        prompt: 'Pick 3 to 5 qualities that matter, then set a target for each.',
        min: 3,
        max: 5,
        options: [
          {
            id: 'a',
            text: 'Fast availability lookups',
            why: 'Patrons check the list again and again while they decide, so a slow list feels broken.',
            correct: true,
            target: {
              label: '99th percentile lookup time',
              unit: 'ms',
              min: 50,
              max: 300,
              why: 'Under 50 ms is more than a phone needs. Over 300 ms the list starts to feel slow.',
            },
          },
          {
            id: 'b',
            text: 'The desk works while the cafe is open',
            why: 'If the desk is down, staff fall back to pen and paper and copies get lost.',
            correct: true,
            target: {
              label: 'Uptime during opening hours',
              unit: '%',
              min: 99,
              max: 99.9,
              why: 'Above 99.9% costs a lot for a cafe. Below 99% means a bad evening every week or so.',
            },
          },
          {
            id: 'c',
            text: 'No copy is ever lent twice',
            why: 'Two tables promised the same box is the failure patrons remember.',
            correct: true,
            target: {
              label: 'Copies lent to two tables at once',
              unit: 'per month',
              min: 0,
              max: 0,
              why: 'This one has no slack. Any double loan means the lending step is wrong.',
            },
          },
          {
            id: 'd',
            text: 'Copies kept in several regions',
            why: 'The cafe is in one building, so there is nothing to spread across regions.',
            correct: false,
            target: {
              label: 'Regions serving the desk',
              unit: 'regions',
              min: 2,
              max: 3,
              why: 'A single site needs a single region.',
            },
          },
          {
            id: 'e',
            text: 'Very high checkout throughput',
            why: 'The desk lends a few games a minute at the busiest. Throughput is not the hard part.',
            correct: false,
            target: {
              label: 'Peak checkouts',
              unit: 'per second',
              min: 1000,
              max: 10000,
              why: 'Real peak is closer to one checkout every few seconds.',
            },
          },
          {
            id: 'f',
            text: 'Payment card compliance',
            why: 'Lending takes no payments, so no card data is stored.',
            correct: false,
            target: {
              label: 'Card data stored',
              unit: 'records',
              min: 1,
              max: 100,
              why: 'The desk should store none.',
            },
          },
        ],
      },
    },
    {
      id: 'math-yes',
      title: 'Estimates: availability reads',
      body: 'Sketch the peak load from patrons watching the availability list on their phones.',
      minutes: 4,
      hints: [
        'The list shows about 25 titles per screen, and each one refreshes every 5 seconds.',
        'Multiply the patrons by the titles per screen, then divide by the refresh gap.',
      ],
      rubric: [
        'Skips the estimate or cannot say whether it matters.',
        'Sees that it matters, but the arithmetic is off by a lot.',
        'Gets about 2,000 reads per second and says what that does to the design.',
      ],
      exercise: {
        type: 'numeric',
        prompt:
          'At peak, 400 patrons each watch a screen of 25 titles, refreshed every 5 seconds. Does this math change the design? If so, how many availability reads per second is that?',
        worthIt: {
          answer: true,
          why: '2,000 reads a second is far more than a small desk database should answer directly, so the list needs a cache.',
        },
        answer: 2000,
        tolerance: 0.1,
        unit: 'reads per second',
        working: '400 patrons x 25 titles / 5 seconds = 2,000 reads per second.',
      },
    },
    {
      id: 'math-no',
      title: 'Estimates: loan history',
      body: 'Decide whether the size of the loan history changes the design.',
      minutes: 3,
      hints: [
        'Count the loans in a day, then in five years.',
        'Compare the total to what one ordinary database holds without trouble.',
      ],
      rubric: [
        'Treats storage as a problem to solve before checking the size.',
        'Does the arithmetic, but still adds storage machinery.',
        'Shows it is tiny and moves on without changing the design.',
      ],
      exercise: {
        type: 'numeric',
        prompt:
          'The cafe lends about 150 games a day and keeps every loan for 5 years, at about 200 bytes each. Does the storage math change the design?',
        worthIt: {
          answer: false,
          why: 'Five years of loans come to under 100 MB. One ordinary database holds that easily, so storage never drives the design.',
        },
      },
    },
    {
      id: 'nouns',
      title: 'Core entities',
      body: 'Pick the nouns the system has to store. Leave out things that are only attributes or belong elsewhere.',
      minutes: 4,
      hints: [
        'An entity has its own identity and its own life: it is created, changes, and is looked up on its own.',
        'Is it a thing the desk tracks, or a detail of something else?',
      ],
      rubric: [
        'Lists everything in the cafe, or merges a title and its copies into one thing.',
        'Has most of the entities, but includes one that is only an attribute.',
        'Separates title from copy, and names loan and patron, without extras.',
      ],
      exercise: {
        type: 'pick',
        prompt: 'Pick the 2 to 4 entities the desk system stores.',
        min: 2,
        max: 4,
        options: [
          {
            id: 'a',
            text: 'Game title',
            why: 'The title is what patrons browse: its name, player count, and description.',
            correct: true,
          },
          {
            id: 'b',
            text: 'Copy',
            why: 'The cafe lends physical boxes. Each copy has its own condition and is lent on its own.',
            correct: true,
          },
          {
            id: 'c',
            text: 'Loan',
            why: 'A loan links a copy to a table for a stretch of time, and it is the record staff look up on return.',
            correct: true,
          },
          {
            id: 'd',
            text: 'Patron',
            why: 'Staff need to know who has a copy when it does not come back.',
            correct: true,
          },
          {
            id: 'e',
            text: 'Shelf label',
            why: 'It is a detail of where a copy lives, not something with a life of its own.',
            correct: false,
          },
          {
            id: 'f',
            text: 'Tournament',
            why: 'Events are out of scope for the desk.',
            correct: false,
          },
          {
            id: 'g',
            text: 'Menu item',
            why: 'Food and drink belong to the cafe till, not to lending.',
            correct: false,
          },
        ],
      },
    },
    {
      id: 'shape',
      title: 'High-level design',
      body: 'Choose the overall shape for the desk system. A design board comes later, so this is a choice for now.',
      minutes: 12,
      hints: [
        'Size the team and the traffic: one cafe, a few staff tablets, and a few hundred phones.',
        'Pick the simplest shape that still lets two tablets agree on who holds a copy.',
      ],
      rubric: [
        'Draws boxes without saying what each one does or why it is there.',
        'A workable design, but with more moving parts than one cafe needs.',
        'A simple design with one source of truth, a cache for reads, and a clear path for checkout.',
      ],
      exercise: {
        type: 'choice',
        prompt: 'Which overall shape fits the desk system best?',
        options: [
          {
            id: 'a',
            text: 'One web service and one relational database, with a small cache for the availability list',
            why: 'One database is the single source of truth, and the cache takes the read load that matters.',
          },
          {
            id: 'b',
            text: 'A separate service and database for titles, copies, loans, and patrons',
            why: 'One cafe and a small team do not need four services. Every extra service is another thing to run.',
          },
          {
            id: 'c',
            text: 'Tablets keep their own copy of the data and sync with each other',
            why: 'Two tablets that sync later can lend the same copy in the meantime.',
          },
          {
            id: 'd',
            text: 'An event stream that every screen replays to work out what is free',
            why: 'It works, but it is heavy machinery for a list of 600 titles.',
          },
        ],
        answer: 'a',
      },
    },
    {
      id: 'dives',
      title: 'Deep dives',
      body: 'Two things can go wrong at the desk. For each one, choose the fix and read why it works.',
      minutes: 12,
      hints: [
        'For the first, ask who reads the list and how often it really changes.',
        'For the second, ask where the decision "this copy is free" is made, and whether two tablets can both make it.',
      ],
      rubric: [
        'Names a problem for each but not a fix, or adds heavy tools for both.',
        'Fixes one of the two with a clear reason.',
        'Caches the list with clearing on change, and lends with a single conditional update.',
      ],
      exercise: {
        type: 'deep-dives',
        prompt: 'For each bottleneck, choose the fix.',
        items: [
          {
            id: 'busy-list',
            bottleneck: 'On a busy evening the availability list is read about 2,000 times a second, and it changes only a few times a minute.',
            options: [
              {
                id: 'a',
                text: 'Keep the list in a cache, clear a title when it is lent or returned, and let entries expire after a short time',
                why: 'Most reads hit the cache, and clearing on change keeps the list honest. The expiry covers a missed clear.',
              },
              {
                id: 'b',
                text: 'Split the database by title so each part gets fewer reads',
                why: 'It adds a lot of work for a table of 600 rows, and the reads are still repeated for no reason.',
              },
              {
                id: 'c',
                text: 'Ask phones to refresh less often, with no other change',
                why: 'It helps a little, but the list is still hard to read quickly and it gets stale in other ways.',
              },
            ],
            answer: 'a',
          },
          {
            id: 'last-copy',
            bottleneck: 'Two staff tablets try to lend the last copy of a game within the same second.',
            options: [
              {
                id: 'a',
                text: 'Staff refresh the screen before they lend a copy',
                why: 'The copy can still be taken in the moments after the refresh, so the race remains.',
              },
              {
                id: 'b',
                text: 'Lend with one conditional update that only succeeds if the copy is still on the shelf',
                why: 'The database decides, once, so exactly one tablet wins and the other is told the copy is gone.',
              },
              {
                id: 'c',
                text: 'Put every checkout in a queue and process it the next morning',
                why: 'A patron cannot wait until tomorrow to play a game.',
              },
            ],
            answer: 'b',
          },
        ],
      },
    },
  ],
});
