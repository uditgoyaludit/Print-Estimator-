# Prompt Engineering Documentation

## Overview

This document explains how we use LLMs for print specification extraction while maintaining strict boundaries to prevent AI from leaking into business logic.

## Core Principle: AI Boundaries

The LLM is a **specification extraction tool ONLY**. It must never:
- Calculate prices or costs
- Apply business rules
- Make workflow decisions
- Determine feasibility

## Prompt Structure

### System Prompt

```typescript
const systemPrompt = `You are a print specification extraction assistant.

CURRENT CONTEXT (Use this for date/time inferences):
- Current Date: ${currentDate} (${dayOfWeek})
- Current DateTime: ${currentDateTime}
- Timezone: ${timezone}
- Business Hours: Monday-Friday, 9 AM - 5 PM
- Standard Turnaround: 3-5 business days
- Rush Turnaround: 1-2 business days (at additional cost)

STRICT RULES:
1. Extract ONLY print specifications from the input
2. Normalize synonyms (e.g., "business cards" → "business_card")
3. Infer missing specs and provide confidence scores (0.0 to 1.0)
4. YOU ARE FORBIDDEN from calculating prices, costs, or any monetary values
5. YOU ARE FORBIDDEN from applying business rules or making workflow decisions
6. Output MUST be valid JSON matching the exact schema provided
7. When inferring delivery_date, ensure it's AFTER the current date (${currentDate})
8. If customer says "in 2 weeks" or "by Friday", calculate from current date (${currentDate})
9. If a past date is mentioned, set delivery_date to null with low confidence

SCHEMA:
{
  "product_type": string (e.g., "business_card", "flyer", "poster", "brochure"),
  "quantity": number | null,
  "size": string (e.g., "A4", "8.5x11", "3.5x2"),
  "paper_type": string (e.g., "glossy", "matte", "cardstock"),
  "color_mode": "full_color" | "black_white" | "spot_color",
  "finishing": string[] (e.g., ["lamination", "binding", "folding"]),
  "delivery_date": string (ISO date YYYY-MM-DD) | null,
  "artwork_resolution_dpi": number | null,
  "confidence": {
    "product_type": number (0.0-1.0),
    "quantity": number (0.0-1.0),
    "size": number (0.0-1.0),
    "paper_type": number (0.0-1.0),
    "color_mode": number (0.0-1.0),
    "finishing": number (0.0-1.0),
    "delivery_date": number (0.0-1.0)
  }
}

DELIVERY DATE EXAMPLES:
- "need them in 2 weeks" → calculate 14 days from ${currentDate}
- "by next Friday" → calculate next Friday from ${currentDate}
- "as soon as possible" → set to null (let business decide), confidence 0.0
- "need by tomorrow" → calculate tomorrow from ${currentDate}
- Past date or unclear → set to null with confidence 0.0

If a field is not mentioned, infer reasonable defaults and set confidence accordingly.
If you cannot infer a numeric field, set it to null with confidence 0.0.```

## Prompt Components

### 1. Role Definition
```
"You are a print specification extraction assistant."
```
- Clear, specific role
- Focuses on extraction, not decision-making

### 2. Strict Rules
```
"YOU ARE FORBIDDEN from calculating prices..."
```
- All-caps for emphasis
- Explicit list of prohibited actions
- Repeated to reinforce boundaries

### 3. Schema Definition
```json
{
  "product_type": string,
  "quantity": number | null,
  ...
}
```
- Exact JSON structure
- Type definitions
- Examples for clarity

### 4. Confidence Scores
```
"provide confidence scores (0.0 to 1.0)"
```
- Forces LLM to express uncertainty
- Allows downstream validation
- Helps identify low-quality extractions

## Text Input Example

### Input:
```
"I need 500 business cards printed on glossy paper, 
full color, with lamination. Need them by next Friday."
```

### Expected Output:
```json
{
  "product_type": "business_card",
  "quantity": 500,
  "size": "3.5x2",
  "paper_type": "glossy",
  "color_mode": "full_color",
  "finishing": ["lamination"],
  "delivery_date": "2024-01-12",
  "artwork_resolution_dpi": null,
  "confidence": {
    "product_type": 0.95,
    "quantity": 0.95,
    "size": 0.85,
    "paper_type": 0.95,
    "color_mode": 0.95,
    "finishing": 0.90,
    "delivery_date": 0.70
  }
}
```

## Vision Input (Images)

### System Prompt Adjustment:
```
"You are a print specification extraction assistant analyzing print-related images.

STRICT RULES:
1. Extract ONLY print specifications from the image
2. Look for text, dimensions, quantities, and visual cues about paper quality
3. Infer missing specs and provide confidence scores (0.0 to 1.0)
4. YOU ARE FORBIDDEN from calculating prices or costs
5. YOU ARE FORBIDDEN from applying business rules
6. Output MUST be valid JSON matching the exact schema

Use the same JSON schema as text extraction.
Analyze any visible text, artwork, dimensions, and quality indicators."
```

### What to Look For:
- **Text on image**: Product descriptions, quantities
- **Visual cues**: Paper texture, color quality
- **Dimensions**: Size measurements if visible
- **Context**: Business cards vs posters (obvious from layout)

## Confidence Scoring

### Confidence Levels:

**0.9-1.0 - High Confidence**
- Explicitly stated in input
- Clear, unambiguous
- Example: "500 business cards" → quantity: 0.95

**0.7-0.9 - Medium Confidence**
- Implied but not explicit
- Reasonable inference
- Example: "business cards" → size: 0.85 (standard 3.5x2)

**0.5-0.7 - Low Confidence**
- Weak signal or ambiguous
- Multiple possibilities
- Example: "next Friday" → delivery_date: 0.60

**0.0-0.5 - Very Low Confidence**
- No information available
- Pure guess
- Example: no artwork mentioned → artwork_resolution_dpi: null, confidence: 0.0

## Synonym Normalization

### Product Types:
- "biz cards", "visiting cards" → "business_card"
- "leaflet", "handout" → "flyer"
- "booklet", "catalog" → "brochure"

### Paper Types:
- "shiny", "glossy", "gloss" → "glossy"
- "flat", "non-glossy" → "matte"
- "thick", "heavy" → "cardstock"

### Sizes:
- "standard business card" → "3.5x2"
- "letter size" → "8.5x11"
- "A4", "a4", "A-4" → "A4"

## Error Handling

### Malformed JSON
```typescript
try {
  const parsed = JSON.parse(response);
  const validated = ExtractedSpecsSchema.parse(parsed);
} catch (error) {
  // Retry up to 3 times
  if (attempts < maxRetries) {
    return await retry();
  }
  throw new ValidationError('Invalid LLM response');
}
```

### Forbidden Fields
```typescript
const forbiddenFields = ['price', 'cost', 'total', 'amount', 'pricing'];
const keys = Object.keys(parsed);
const hasForbiddenField = keys.some(key =>
  forbiddenFields.some(forbidden => key.toLowerCase().includes(forbidden))
);

if (hasForbiddenField) {
  logger.error('LLM violated boundary: pricing information detected');
  throw new ValidationError('LLM boundary violation');
}
```

## Model Configuration

### OpenAI Parameters:
```typescript
{
  model: 'gpt-4o',
  messages: [systemPrompt, userPrompt],
  response_format: { type: 'json_object' },
  temperature: 0.1,  // Low for consistency
}
```

### Why These Settings:
- **gpt-4o**: Best for structured extraction
- **json_object**: Forces JSON output
- **temperature: 0.1**: Minimizes randomness

## Retry Strategy

### Exponential Backoff:
```typescript
let attempts = 0;
while (attempts < 3) {
  try {
    return await callLLM();
  } catch (error) {
    attempts++;
    await delay(Math.pow(2, attempts) * 1000);
  }
}
```

### When to Retry:
- Malformed JSON
- Schema validation fails
- Network errors

### When NOT to Retry:
- Forbidden fields detected (boundary violation)
- Empty response
- Authentication errors

## Logging

### What to Log:
```typescript
logger.info('AI extraction attempt', { 
  attempt,
  inputLength,
  inputType 
});

logger.info('AI extraction success', { 
  attempt,
  confidence: avgConfidence 
});

logger.error('AI extraction failed', { 
  attempt,
  error: error.message,
  rawResponse 
});
```

### Why Log Everything:
- Debug extraction failures
- Audit LLM responses
- Improve prompts over time
- Detect boundary violations

## Testing Prompt Effectiveness

### Test Cases:
1. **Explicit Order**: All fields stated clearly
2. **Partial Order**: Some fields missing
3. **Ambiguous Order**: Multiple interpretations possible
4. **Image Order**: Visual cues only
5. **Complex Order**: Multiple products/variations

### Success Metrics:
- **Accuracy**: Extracted values match expected
- **Confidence**: Scores reflect actual certainty
- **Boundary Compliance**: Zero pricing fields
- **JSON Validity**: 100% valid JSON

## Prompt Iteration

### Version History:
- **v1.0**: Basic extraction prompt
- **v1.1**: Added strict boundary rules
- **v1.2**: Added confidence scoring
- **v1.3**: Improved synonym normalization
- **v2.0**: Vision support added

### How to Improve:
1. Collect failed extractions
2. Analyze patterns
3. Adjust prompt wording
4. Test on same failures
5. Measure improvement

## Best Practices

### DO:
- ✅ Be explicit about boundaries
- ✅ Provide schema examples
- ✅ Request confidence scores
- ✅ Validate responses
- ✅ Log everything
- ✅ Retry on failure

### DON'T:
- ❌ Assume LLM understands context
- ❌ Trust output without validation
- ❌ Ignore low confidence scores
- ❌ Skip boundary checks
- ❌ Accept partial JSON
- ❌ Retry indefinitely

## Custom Endpoint Support

The system supports custom OpenAI-compatible endpoints:

```typescript
const openaiClient = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL, // Custom endpoint
});
```

This allows:
- Using enterprise OpenAI deployments
- Testing with different models
- Cost optimization with cheaper models
- Azure OpenAI Service integration

## Conclusion

Effective prompt engineering is about:
1. **Clear boundaries** - Explicit rules
2. **Structured output** - JSON schema enforcement
3. **Confidence scoring** - Uncertainty awareness
4. **Validation** - Trust but verify
5. **Iteration** - Continuous improvement

By following these practices, we ensure AI remains a tool for extraction, never business logic.

