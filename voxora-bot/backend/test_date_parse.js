function normalize(val) {
  if (!val) return '';
  let clean = val.trim().toLowerCase();
  
  // 1. Remove "of"
  clean = clean.replace(/\bof\b/g, ' ');
  
  // 2. Normalize a.m. / p.m. to am/pm (e.g. "p.m." -> "pm", "a.m." -> "am")
  // Let's use a regex that matches a.m., p.m., a.m, p.m, am, pm with/without spaces/dots
  clean = clean.replace(/([ap])\s*\.\s*m\s*\./gi, '$1m');
  clean = clean.replace(/([ap])\s*\.\s*m/gi, '$1m');

  // 3. Fix merged year and hour (e.g. "200612" -> "2006 12", "202612" -> "2026 12")
  // Usually matches a 4 digit year starting with 19 or 20, followed directly by 1 or 2 digits
  clean = clean.replace(/\b(19\d{2}|20\d{2})(\d{1,2})\b/g, '$1 $2');
  
  // Replace English word ordinals
  const ordinalsMap = {
    'twenty-first': '21st',
    'twenty first': '21st',
    'twenty-second': '22nd',
    'twenty second': '22nd',
    'twenty-third': '23rd',
    'twenty third': '23rd',
    'twenty-fourth': '24th',
    'twenty fourth': '24th',
    'twenty-fifth': '25th',
    'twenty fifth': '25th',
    'twenty-sixth': '26th',
    'twenty sixth': '26th',
    'twenty-seventh': '27th',
    'twenty seventh': '27th',
    'twenty-eighth': '28th',
    'twenty eighth': '28th',
    'twenty-ninth': '29th',
    'twenty ninth': '29th',
    'thirty-first': '31st',
    'thirty first': '31st',
    'thirty-second': '32nd',
    'thirty second': '32nd',
    'thirtieth': '30th',
    'twentieth': '20th',
    'nineteenth': '19th',
    'eighteenth': '18th',
    'seventeenth': '17th',
    'sixteenth': '16th',
    'fifteenth': '15th',
    'fourteenth': '14th',
    'thirteenth': '13th',
    'twelfth': '12th',
    'eleventh': '11th',
    'tenth': '10th',
    'ninth': '9th',
    'eighth': '8th',
    'seventh': '7th',
    'sixth': '6th',
    'fifth': '5th',
    'fourth': '4th',
    'third': '3rd',
    'second': '2nd',
    'first': '1st'
  };

  for (const word of Object.keys(ordinalsMap)) {
    const regex = new RegExp(`\\b${word}\\b`, 'g');
    clean = clean.replace(regex, ordinalsMap[word]);
  }

  // Convert "o'clock" or "o clock" to ":00" (e.g. "6 o clock" -> "6:00")
  clean = clean.replace(/(\d+)\s*(o'clock|o\s*clock|o'\s*clock)\b/g, '$1:00');

  // Remove numeric ordinal suffixes (st, nd, rd, th) from digits (e.g. "21st" -> "21")
  clean = clean.replace(/(\d+)(st|nd|rd|th)\b/g, '$1');

  return clean;
}

const inputs = [
  "21st june 2006 12:00 p.m.",
  "21st june 200612",
  "twenty first of june 6 p.m.",
  "21st june 21 o clock",
  "21st june 2006 12:00 AM",
  "21st june 202612"
];

for (const input of inputs) {
  const norm = normalize(input);
  const parsed = Date.parse(norm);
  console.log(`Input: "${input}"\nNormalized: "${norm}"\nParsed: ${!isNaN(parsed) ? new Date(parsed).toISOString() : 'NaN'}\n`);
}
