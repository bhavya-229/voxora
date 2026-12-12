export class EchoCancellationEngine {
  constructor(options = {}) {
    this.wordSimilarityThreshold = options.wordSimilarityThreshold || 0.70;
    this.matchRatioThreshold = options.matchRatioThreshold || 0.45;
  }

  isEcho(recognizedText, aiText) {
    if (!recognizedText || !aiText) return false;

    // Normalize texts
    const cleanRec = recognizedText.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    const cleanAi = aiText.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    
    if (!cleanRec) return true;
    
    const recWords = cleanRec.split(/\s+/).filter(Boolean);
    const aiWords = cleanAi.split(/\s+/).filter(Boolean);

    // If recognized sequence is much longer than AI sequence, it's highly unlikely to be pure echo
    if (recWords.length > aiWords.length + 3) return false;

    // List of common stop words to allow single-word filtering
    const stopWords = new Set([
      "i", "me", "my", "we", "our", "you", "your", "he", "him", "his", "she", "her", "it", "its", 
      "they", "them", "their", "this", "that", "these", "those", "am", "is", "are", "was", "were", 
      "be", "been", "being", "have", "has", "had", "do", "does", "did", "a", "an", "the", "and", 
      "but", "if", "or", "because", "as", "until", "while", "of", "at", "by", "for", "with", 
      "about", "against", "between", "into", "through", "during", "before", "after", "above", 
      "below", "to", "from", "up", "down", "in", "out", "on", "off", "over", "under", "again", 
      "further", "then", "once", "here", "there", "when", "where", "why", "how", "all", "any", 
      "both", "each", "few", "more", "most", "other", "some", "such", "no", "nor", "not", "only", 
      "own", "same", "so", "than", "too", "very", "can", "will", "just", "should", "now"
    ]);

    // If it's a single word, only filter it if it's a stop word
    if (recWords.length === 1) {
      const word = recWords[0];
      if (!stopWords.has(word)) {
        return false; // Content words should not be filtered as single-word echoes
      }
    }

    // Slide a window of size recWords.length over aiWords to find a contiguous match
    for (let i = 0; i <= aiWords.length - recWords.length; i++) {
      let matchCount = 0;
      for (let j = 0; j < recWords.length; j++) {
        const rw = recWords[j];
        const aw = aiWords[i + j];
        
        if (rw === aw) {
          matchCount++;
        } else if (rw.length > 3 && aw.length > 3 && this.getWordSimilarity(rw, aw) > this.wordSimilarityThreshold) {
          matchCount++;
        } else {
          const rwSoundex = this.getSoundex(rw);
          const awSoundex = this.getSoundex(aw);
          if (rwSoundex && awSoundex && rwSoundex === awSoundex) {
            matchCount++;
          }
        }
      }
      if (matchCount === recWords.length) {
        console.log(`[EchoCancellationEngine] ECHO DETECTED (Contiguous) | recognized: "${cleanRec}" | AI: "${cleanAi}"`);
        return true; // Contiguous match found
      }
    }

    return false;
  }

  getLevenshteinDistance(a, b) {
    const tmp = [];
    for (let i = 0; i <= a.length; i++) {
      tmp[i] = [i];
    }
    for (let j = 0; j <= b.length; j++) {
      tmp[0][j] = j;
    }
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        tmp[i][j] = Math.min(
          tmp[i - 1][j] + 1,
          tmp[i][j - 1] + 1,
          tmp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
    }
    return tmp[a.length][b.length];
  }

  getWordSimilarity(w1, w2) {
    const dist = this.getLevenshteinDistance(w1, w2);
    const maxLen = Math.max(w1.length, w2.length);
    return maxLen === 0 ? 1.0 : 1.0 - dist / maxLen;
  }

  getSoundex(word) {
    if (!word) return '';
    const cleanWord = word.toUpperCase().replace(/[^A-Z]/g, '');
    if (cleanWord.length === 0) return '';
    
    const firstLetter = cleanWord[0];
    const codes = {
      B: 1, F: 1, P: 1, V: 1,
      C: 2, G: 2, J: 2, K: 2, Q: 2, S: 2, X: 2, Z: 2,
      D: 3, T: 3,
      L: 4,
      M: 5, N: 5,
      R: 6
    };
    
    let result = firstLetter;
    let prevCode = codes[firstLetter] || 0;
    
    for (let i = 1; i < cleanWord.length; i++) {
      const char = cleanWord[i];
      const code = codes[char] || 0;
      if (code > 0 && code !== prevCode) {
        result += code;
      }
      prevCode = code;
      if (result.length === 4) break;
    }
    
    return result.padEnd(4, '0');
  }
}
