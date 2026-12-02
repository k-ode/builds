(() => {
  const scenarios = [
    ['Ticket', 'title', 'priority', 'resolved', ['open', 'in-progress', 'closed']],
    ['Order', 'customer', 'quantity', 'shipped', ['placed', 'packed', 'delivered']],
    ['Track', 'artist', 'seconds', 'liked', ['queued', 'playing', 'finished']],
    ['Book', 'author', 'pages', 'borrowed', ['available', 'reserved', 'returned']],
    ['Trip', 'destination', 'nights', 'confirmed', ['planned', 'booked', 'completed']],
    ['Recipe', 'name', 'servings', 'favorite', ['draft', 'tested', 'published']],
    ['Lesson', 'subject', 'minutes', 'reviewed', ['upcoming', 'started', 'done']],
    ['Device', 'model', 'battery', 'connected', ['offline', 'pairing', 'online']],
  ];

  function makePuzzle(day) {
    const number = ((day - 1) % 16) + 1;
    const [name, label, count, flag, states] = scenarios[Math.floor((day - 1) / 16) % scenarios.length];
    const [first, middle, last] = states.map(state => JSON.stringify(state));
    const sample = `"Sample ${name.toLowerCase()}"`;
    const model = `type ${name} = {\n  ${label}: string;\n  ${count}: number;\n  ${flag}: boolean;\n};\n\n`;
    const equal = (label, actual, expected) => ({ label, expression: `Equal<${actual}, ${expected}>` });
    const fits = (label, actual, expected) => ({ label, expression: `[${actual}] extends [${expected}] ? true : false` });
    const rejects = (label, actual, expected) => ({ label, expression: `[${actual}] extends [${expected}] ? false : true` });
    const alias = (title, topic, prompt, hint, target, answer, checks, context = '', examples = checks.map(check => check.label)) => {
      const features = {
        5: ['keyof'], 6: ['typeof'], 7: [`["${count}"]`], 9: ['Pick'], 10: ['Omit'],
        13: ['Record'], 14: ['Partial'], 15: ['&'], 16: ['ReturnType', 'typeof'],
      };
      return {
        title, topic, prompt, hint, examples, checks, context,
        target: target.split('<')[0], features: features[number] ?? [],
        starter: `${context}type ${target} = unknown;\n`,
        solution: `${context}type ${target} = ${answer};\n`,
      };
    };

    switch (number) {
      case 1: {
        const target = `${name}Status`;
        const allowed = [first, middle, last];
        const allowedType = allowed.join(' | ');
        return alias('Three states, one type', 'Literal unions',
          `A ${name.toLowerCase()} can be ${first}, ${middle}, or ${last}. Replace unknown with a type that accepts exactly those three strings.`,
          'Quote each value and use a vertical bar (|) between the values.', target, allowedType,
          [...allowed.map(value => fits(`Accepts ${value}`, value, target)), equal('Allows exactly those three values', target, allowedType)],
          '// Replace unknown with the allowed statuses.\n', [...allowed.map(value => `Accept ${value}`), 'Reject "unknown"']);
      }
      case 2:
        return alias('Make room for missing data', 'Optional properties',
          `A ${name.toLowerCase()} always has ${label} (a string). Its ${count} is a number when supplied. Define the object type for both cases.`,
          'Place a question mark after the property name that can be left out.', `${name}Input`, `{ ${label}: string; ${count}?: number }`, [
            fits(`Accepts { ${label}: ${sample} }`, `{ ${label}: string }`, `${name}Input`),
            fits(`Accepts { ${label}: ${sample}, ${count}: 2 }`, `{ ${label}: string; ${count}: number }`, `${name}Input`),
            rejects(`Requires ${label}`, '{}', `${name}Input`),
            rejects(`Rejects a string for ${count}`, `{ ${label}: string; ${count}: string }`, `${name}Input`),
          ]);
      case 3:
        return alias('Order matters', 'Tuples',
          `A compact ${name.toLowerCase()} entry holds two values in order. Put a string for ${label} first and a number for ${count} second.`,
          'Put both types inside square brackets and separate them with a comma.', `${name}Entry`, '[string, number]', [
            fits(`Accepts [${sample}, 2]`, '[string, number]', `${name}Entry`),
            rejects('Rejects the reversed pair', '[number, string]', `${name}Entry`),
            rejects('Rejects an entry with three values', '[string, number, number]', `${name}Entry`),
          ]);
      case 4:
        return alias('A value may be missing', 'Nullable types',
          `A lookup returns the ${label} string or explicit null if a ${name.toLowerCase()} is missing. Model both possible outcomes.`,
          'Use a union with null as one member.', `${name}Lookup`, 'string | null', [
            fits(`Accepts ${sample}`, 'string', `${name}Lookup`),
            fits('Accepts null', 'null', `${name}Lookup`),
            equal('Allows exactly string or null', `${name}Lookup`, 'string | null'),
          ]);
      case 5:
        return alias('Get the field names', 'keyof',
          `Derive the union of all field names from ${name}. The type should stay in sync when a field is added.`,
          'The keyof operator takes an object type and returns its property names.', `${name}Key`, `keyof ${name}`, [
            equal(`Produces "${label}" | "${count}" | "${flag}"`, `${name}Key`, `keyof ${name}`),
          ], model, [`Accept "${label}" and "${flag}"`, 'Reject "id"']);
      case 6:
        return alias('Read a type from a value', 'typeof',
          `Describe the shape of the existing ${name.toLowerCase()} value. Derive the type from the value so changes to the object carry through.`,
          'In a type alias, typeof can refer to a variable name.', `${name}Shape`, `typeof example`, [
            equal(`Matches the inferred shape of example`, `${name}Shape`, 'typeof example'),
          ], `const example = { ${label}: ${sample}, ${count}: 2 };\n\n`, [`Includes ${label} as string`, `Includes ${count} as number`]);
      case 7:
        return alias('Look up one field', 'Indexed access types',
          `Read the type of ${count} directly from ${name}. If that property changes later, your alias should follow it.`,
          'Index into the object type with the quoted property name.', `${name}Count`, `${name}["${count}"]`, [
            equal(`Matches the type of ${name}["${count}"]`, `${name}Count`, `${name}["${count}"]`),
          ], model, ['Accepts a number', 'Rejects a string']);
      case 8:
        return alias('Protect a field', 'Readonly properties',
          `Represent a ${name.toLowerCase()} with one protected field. Mark ${label} as readonly and leave the other fields writable.`,
          'Add readonly before the one property name you want to protect.', `Saved${name}`, `{ readonly ${label}: string; ${count}: number; ${flag}: boolean }`, [
            equal(`Makes only ${label} readonly`, `Saved${name}`, `{ readonly ${label}: string; ${count}: number; ${flag}: boolean }`),
          ], model, [`Protects ${label}`, `Allows writes to ${count} and ${flag}`]);
      case 9:
        return alias('Choose the fields to show', 'Pick',
          `A list view needs two fields from ${name}, ${label} and ${count}. Use a utility type to select them.`,
          'Pick takes the object type and a union of field names.', `${name}Preview`, `Pick<${name}, "${label}" | "${count}">`, [
            equal(`Keeps only ${label} and ${count}`, `${name}Preview`, `Pick<${name}, "${label}" | "${count}">`),
          ], model);
      case 10:
        return alias('Leave one field out', 'Omit',
          `Make a view of ${name} that leaves out ${flag}. Use a utility type so newly added fields still show up in the view.`,
          'Omit takes the object type and the key to leave out.', `Public${name}`, `Omit<${name}, "${flag}">`, [
            equal(`Keeps all fields except ${flag}`, `Public${name}`, `Omit<${name}, "${flag}">`),
          ], model);
      case 11:
        return alias('Match the shape to the state', 'Discriminated unions',
          `When a ${name.toLowerCase()} is ${first}, it carries a string ${label}. When it is ${last}, it carries a numeric ${count}. Give each shape a status field.`,
          'Make a union of two object types. Give status a different string literal type in each object.', `${name}Event`, `\n  | { status: ${first}; ${label}: string }\n  | { status: ${last}; ${count}: number }`, [
            fits(`Accepts ${first} with ${label}`, `{ status: ${first}; ${label}: string }`, `${name}Event`),
            fits(`Accepts ${last} with ${count}`, `{ status: ${last}; ${count}: number }`, `${name}Event`),
            rejects(`Rejects ${last} with only ${label}`, `{ status: ${last}; ${label}: string }`, `${name}Event`),
            rejects(`Rejects ${middle}`, `{ status: ${middle} }`, `${name}Event`),
          ]);
      case 12:
        return alias('Keep the supplied type', 'Generic type aliases',
          `Fill in ${name}Field<T> so its value property has exactly the type supplied as T.`,
          'Use T as the property type inside an object.', `${name}Field<T>`, '{ value: T }', [
            equal('Preserves string', `${name}Field<string>`, '{ value: string }'),
            equal('Preserves number', `${name}Field<number>`, '{ value: number }'),
            equal('Preserves a literal type', `${name}Field<${first}>`, `{ value: ${first} }`),
          ]);
      case 13:
        return alias('Count each status', 'Record',
          `Make a lookup with one numeric value for each member of ${name}Status.`,
          'Record takes a type for the keys and a type for the values.', `${name}Counts`, `Record<${name}Status, number>`, [
            equal('Requires a number for every status', `${name}Counts`, `Record<${name}Status, number>`),
          ], `type ${name}Status = ${states.map(state => JSON.stringify(state)).join(' | ')};\n\n`, states.map(state => `Requires a number for "${state}"`));
      case 14:
        return alias('Edit just one field', 'Partial',
          `A patch can update any subset of ${name} fields. Make every property optional while preserving its original type.`,
          'Partial takes a type and makes all of its properties optional.', `${name}Patch`, `Partial<${name}>`, [
            equal('Makes all fields optional with their original types', `${name}Patch`, `Partial<${name}>`),
          ], model, [`Accept { ${count}: 2 }`, 'Accept {}', `Reject { ${count}: "two" }`]);
      case 15:
        return alias('Combine two sets of fields', 'Intersection types',
          `A saved ${name.toLowerCase()} has all of its original fields plus the id from Identified. Combine those types into one alias.`,
          'Use an ampersand (&) to combine the requirements.', `Identified${name}`, `${name} & Identified`, [
            fits('Accepts an object with all original fields and an id', `${name} & Identified`, `Identified${name}`),
            rejects('Requires an id', name, `Identified${name}`),
            rejects('Requires the original fields', 'Identified', `Identified${name}`),
          ], `${model}type Identified = { id: string };\n\n`);
      case 16:
        return alias('Read the result type', 'ReturnType',
          `Derive the return type of make${name}. Keep your alias in sync with the function's return value.`,
          'Combine ReturnType with typeof to refer to the function’s type.', `New${name}`, `ReturnType<typeof make${name}>`, [
            equal('Matches the inferred return type', `New${name}`, `ReturnType<typeof make${name}>`),
          ], `function make${name}(${label}: string) {\n  return { ${label}, ${count}: 0 };\n}\n\n`, [`Returns an object with ${label} and ${count}`]);
    }
  }

  globalThis.typeDailyPuzzle = makePuzzle;
})();
