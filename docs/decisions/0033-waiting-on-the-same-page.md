# 0033: The wait for the next question stays on the same page

Date: 2026-12-31

After Next, the server grades the answer before it sends the next question. Two grey boxes used to
stand in for the page meanwhile, the footer and the button each described the wait, and the timer
stopped without saying so.

- The answered question stays and looks sent: its text and controls quieten, the answer itself stays
  readable, and a chosen option stays at full strength. Nothing on it can be pressed.
- One thing moves: a line on the footer's top edge, from 0.4 seconds, so quick replies show none. The
  button names what is coming ("Getting question 5") and keeps its place.
- The timer reads "paused" while it is. Past the free sending time it runs again, and the footer says
  so. After 10 seconds the footer says the wait is long and the answer is saved.
- While a recording uploads the line shows how much has gone. `net.fetch` can't tell, so a voice answer
  goes through `net.request` (`upload-fetch.ts`), which still sends a `Content-Length`.
- When sending fails, the answer opens again and the main button becomes "Send again".
- The next question rises into place in 0.24 seconds and can be used at once. The old one doesn't
  animate out, which would hold the new one back while the timer runs.
- Main logs how long each reply took, to judge these times by.

Tried and dropped: a line that drew pictures, and a ring that counted questions. Both were decoration.
