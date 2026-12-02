(function () {
  const legacyPuzzle = globalThis.typeDailyPuzzle;
  // Each test compares the learner's type with the type required by the brief.
  const deck = [
    {
      title: 'The train that never left', topic: 'Core · Repair a model',
      prompt: 'The departures board can currently show a cancelled train with a platform. Repair Departure. A boarding train needs a numeric platform. A cancelled train must carry a reason and cannot have a platform.',
      starter: 'type Departure = {\n  state: "boarding" | "cancelled";\n  platform?: number;\n  reason?: string;\n};',
      answer: 'type Departure =\n  | { state: "boarding"; platform: number; reason?: never }\n  | { state: "cancelled"; reason: string; platform?: never };',
      hint: 'Describe each state as its own object type. An optional property of type never rules out a supplied value.',
      tests: [
        ['Boarding on platform 3', '{state:"boarding"; platform:3} extends Departure ? true : false', 'true'],
        ['A cancelled train can give a reason', '{state:"cancelled"; reason:"snow"} extends Departure ? true : false','true'],
        ['Boarding needs a platform','{state:"boarding"} extends Departure ? true : false','false'],
        ['A cancellation needs a reason','{state:"cancelled"} extends Departure ? true : false','false'],
        ['Cancelled trains cannot claim a platform','{state:"cancelled"; reason:"snow"; platform:3} extends Departure ? true : false','false'],
        ['A platform is a number','{state:"boarding"; platform:"three"} extends Departure ? true : false','false']
      ]
    },
    {
      title: 'The museum label', topic: 'Quick · Predict inference',
      prompt: 'Both labels start out as "amber". One sits behind glass and one can be rewritten. Predict the inferred type of each property and enter the two types in order, without referring back to the objects.',
      context:'const display = { stone: "amber" } as const;\nconst drawer = { stone: "amber" };',
      starter:'type Prediction = [string, string];',answer:'type Prediction = ["amber", string];',
      hint:'A const variable can still point to a mutable object. Which declaration also freezes the property type?',
      tests:[['First slot matches the display label','Prediction[0]','typeof display.stone'],['Second slot matches the drawer label','Prediction[1]','typeof drawer.stone'],['Exactly two predictions','Prediction["length"]','2']]
    },
    {
      title:'Names in the night bus route',topic:'Stretch · Parse a string',
      prompt:'Write ParamNames<Path> for the night bus router. Read slash-separated segments and return the names of all segments beginning with a colon. A route with no parameters produces never.',
      starter:'type ParamNames<Path extends string> = Path;',answer:'type ParamNames<Path extends string> =\n  Path extends `${infer Head}/${infer Tail}`\n    ? ParamNames<Head> | ParamNames<Tail>\n    : Path extends `:${infer Name}` ? Name : never;',
      hint:'Split once at a slash and ask the same question about each piece. Only a whole segment beginning with a colon contributes a name.',
      tests:[['/line/:line/stop/:stop gives line | stop','ParamNames<"/line/:line/stop/:stop">','"line" | "stop"'],['/depot gives no names','ParamNames<"/depot">','never'],['Repeated names collapse','ParamNames<":id/:id/">','"id"'],['Ignore colons inside ordinary segments','ParamNames<"log:time/:stamp">','"stamp"']]
    },
    {
      title:'Headphones for one',topic:'Core · Fix a signature',
      prompt:'The current firstTrack declaration forgets which track leads the playlist. Change its signature so the first element of any nonempty readonly tuple comes back with its precise type. An empty playlist must be rejected.',
      starter:'declare function firstTrack(list: readonly unknown[]): unknown;',
      answer:'declare function firstTrack<T>(list: readonly [T, ...unknown[]]): T;',
      setup:'const opener = firstTrack(["Aurora", 3] as const);\nconst other = firstTrack([42] as const);',
      hint:'Make the first tuple slot required and give it its own type parameter. The remaining slots can use a rest element.',
      tests:[['The first title stays "Aurora"','typeof opener','"Aurora"'],['A numeric opener stays 42','typeof other','42'],['An empty playlist is invalid','readonly [] extends Parameters<typeof firstTrack>[0] ? true : false','false']]
    },
    {
      title:'Last call at the planetarium',topic:'Quick · Edit a value',
      prompt:'Keep the three shows and their order. Change the declaration so the compiler remembers the exact show in each slot and prevents the schedule from being reordered.',
      starter:'const shows = ["Moon", "Mars", "Io"];',answer:'const shows = ["Moon", "Mars", "Io"] as const;',
      hint:'A const assertion on an array literal captures both the order and the literal values.',
      tests:[['The second show is Mars','typeof shows[1]','"Mars"'],['There are exactly three shows','typeof shows["length"]','3'],['The schedule is a readonly tuple','typeof shows','readonly ["Moon", "Mars", "Io"]']]
    },
    {
      title:'The sound engineer’s mixer',topic:'Stretch · Filter keys',
      prompt:'Only numeric controls get a dial. Write DialKeys<T> so the mixer accepts the names of numeric properties and ignores switches, labels, and properties that might hold text.',
      starter:'type DialKeys<T> = keyof T;',answer:'type DialKeys<T> = {\n  [K in keyof T]-?: T[K] extends number ? K : never\n}[keyof T];',
      hint:'Map each key to itself or never, depending on its value type. Index that map with all its keys to collect the winners.',
      tests:[['gain and pan get dials','DialKeys<{gain:number; pan:0|1; muted:boolean}>','"gain" | "pan"'],['A mixed control gets no dial','DialKeys<{mode:number|string; name:string}>','never'],['An optional label contributes nothing','DialKeys<{caption?:string; speed:2}>','"speed"']]
    },
    {
      title:'A postcard in two pieces',topic:'Core · Reassemble a tuple',
      prompt:'A torn postcard split a message into two readonly tuples. Write Join<A, B> to rebuild one mutable tuple with every item in its original position.',
      starter:'type Join<A extends readonly unknown[], B extends readonly unknown[]> = [A, B];',answer:'type Join<A extends readonly unknown[], B extends readonly unknown[]> = [...A, ...B];',
      hint:'Spreading a tuple inside another tuple inserts its elements as individual slots.',
      tests:[['Two pieces become three slots','Join<readonly ["meet", 7], readonly ["east"]>','["meet", 7, "east"]'],['An empty first piece works','Join<[], readonly [false]>','[false]'],['Two empty pieces produce []','Join<[], []>','[]']]
    },
    {
      title:'Lost and found frequencies',topic:'Quick · Decode a union',
      prompt:'The radio hears three signals. Only one variant carries the actual weather bulletin. Recover its payload type from Signal so a change to the bulletin is reflected automatically.',
      context:'type Signal =\n  | { kind: "noise" }\n  | { kind: "weather"; payload: { wind: number; icy: boolean } }\n  | { kind: "music"; payload: string };',
      starter:'type Bulletin = Signal;',answer:'type Bulletin = Extract<Signal, { kind: "weather" }>["payload"];',
      hint:'First select the variant by kind, then read the type of its payload property.',
      tests:[['Expose just the weather payload','Bulletin','Extract<Signal, { kind:"weather" }>["payload"]']]
    },
    {
      title:'Two keys to the observatory',topic:'Stretch · Design a contract',
      prompt:'Observers can sign in with a badge or a guest code. Define Pass so exactly one credential is present, even when the object comes from a variable with both properties.',
      starter:'type Pass = { badge?: number; guestCode?: string };',answer:'type Pass =\n  | { badge: number; guestCode?: never }\n  | { guestCode: string; badge?: never };',
      hint:'Object types allow extra properties when checking a variable. In each branch, explicitly forbid the credential belonging to the other branch.',
      tests:[['Badge 17 admits an observer','{badge:17} extends Pass ? true : false','true'],['A guest code works','{guestCode:"nova"} extends Pass ? true : false','true'],['No credentials is invalid','{} extends Pass ? true : false','false'],['Both credentials is invalid','{badge:17;guestCode:"nova"} extends Pass ? true : false','false'],['Badges must be numeric','{badge:"17"} extends Pass ? true : false','false']]
    },
    {
      title:'The pottery kiln',topic:'Core · Trace a state machine',
      prompt:'A pot moves from wet to dry. A dry pot can be fired or reclaimed as wet clay. A fired pot has no next state. Implement Next<S>, including when the current state is a union.',
      context:'type Stage = "wet" | "dry" | "fired";',
      starter:'type Next<S extends Stage> = Stage;',answer:'type Next<S extends Stage> =\n  S extends "wet" ? "dry" :\n  S extends "dry" ? "wet" | "fired" : never;',
      hint:'Use a conditional type for each state. A conditional on a bare type parameter considers each member of a union separately.',
      tests:[['Wet can only become dry','Next<"wet">','"dry"'],['Dry offers two paths','Next<"dry">','"wet" | "fired"'],['Fired is terminal','Next<"fired">','never'],['Wet or fired still has one possible move','Next<"wet"|"fired">','"dry"']]
    },
    {
      title:'Receipts with a return address',topic:'Quick · Read a call signature',
      prompt:'A receipt printer changed its arguments. Derive ReprintArgs from printReceipt so callers can replay a call, including its optional second argument.',
      context:'declare function printReceipt(order: number, duplicate?: boolean): string;',
      starter:'type ReprintArgs = string[];',answer:'type ReprintArgs = Parameters<typeof printReceipt>;',
      hint:'TypeScript has a utility type that collects the parameters of a function type into a tuple.',
      tests:[['Match the entire argument tuple','ReprintArgs','Parameters<typeof printReceipt>'],['A receipt can use just the order number','[123] extends ReprintArgs ? true : false','true']]
    },
    {
      title:'One crate, one verdict',topic:'Stretch · Debug a conditional',
      prompt:'A crate passes only if every possible cargo type is glass. The inspector currently gives a mixed crate two verdicts. Fix Verdict<T> so each nonempty union receives a single yes or no.',
      starter:'type Verdict<T> = T extends "glass" ? "yes" : "no";',answer:'type Verdict<T> = [T] extends ["glass"] ? "yes" : "no";',
      hint:'A conditional distributes over a bare type parameter. Wrapping both sides in a single-element tuple tests the whole union together.',
      tests:[['Glass passes','Verdict<"glass">','"yes"'],['Glass mixed with brass fails','Verdict<"glass"|"brass">','"no"'],['A crate of tools fails','Verdict<"spade"|"fork">','"no"'],['Unknown cargo fails','Verdict<unknown>','"no"']]
    },
    {
      title:'Lights at curtain call',topic:'Core · Generate an event vocabulary',
      prompt:'Each lighting channel emits an event ending in Changed. Derive the event names from the string keys of any control desk. Ignore numeric keys.',
      starter:'type LightEvent<T> = keyof T;',answer:'type LightEvent<T> = `${Extract<keyof T, string>}Changed`;',
      hint:'Combine a template literal type with the string members of keyof T.',
      tests:[['spot and wash get distinct events','LightEvent<{spot:number;wash:number}>','"spotChanged"|"washChanged"'],['A numeric socket gets no event','LightEvent<{3:boolean;beam:boolean}>','"beamChanged"'],['An empty desk emits nothing','LightEvent<{}>','never']]
    },
    {
      title:'Who signed the expedition log?',topic:'Quick · Find the counterexample',
      prompt:'Two archivists disagree. One says every Record<string, string> contains a captain entry. Supply a concrete object that fits the record but has no captain key. Keep at least one signed role, so an empty log cannot settle the bet.',
      starter:'const log = { captain: "Ada" };',answer:'const log = { navigator: "Ada" };',
      hint:'An index signature describes the values of keys that exist. Think of a different role on the expedition.',
      tests:[['All signatures are strings','typeof log extends Record<string,string> ? true : false','true'],['At least one named role signed','keyof typeof log extends never ? false : true','true'],['There is no captain entry','"captain" extends keyof typeof log ? true : false','false']]
    }
  ];
  globalThis.typeDailyPuzzle = function (number, edition = 'studio') {
    if (edition === 'legacy') return legacyPuzzle(number);
    const index = ((number - 6) % deck.length + deck.length) % deck.length;
    const card = deck[index];
    const context = card.context ? card.context + '\n\n' : '';
    return {
      ...card, context, features: [],
      starter: context + card.starter + '\n', solution: context + card.answer + '\n',
      examples: card.tests.map(([label]) => label),
      checks: card.tests.map(([label, actual, expected]) => ({label, expression: `Equal<${actual}, ${expected}>`}))
    };
  };
})();
