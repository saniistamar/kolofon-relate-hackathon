// id: wsTouched
// question: When was a Wikisource leaf last touched?
MATCH (p:Page) WHERE p.revised_at IS NOT NULL
RETURN min(p.revised_at) AS first, max(p.revised_at) AS last, count(p) AS leaves
