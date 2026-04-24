\# Quiz Leaderboard Aggregator



\## What this project does

Polls a quiz validator API 10 times, removes duplicate scores,

and submits a correct final leaderboard.



\## How to run



\### Requirements

\- Node.js version 18 or higher



\### Steps

1\. Clone the repository

&#x20;  git clone https://github.com/palak090405/quiz-leaderboard.git



2\. Go into the folder

&#x20;  cd quiz-leaderboard



3\. Open index.js and change your registration number

&#x20;  const REG\_NO = "your-reg-number-here";



4\. Run the program

&#x20;  node index.js



5\. Wait 50 seconds for all 10 polls to complete



\## How duplicate handling works

Each score event has a roundId and a participant name.

If the same roundId + participant appears again in a later poll,

it is ignored. This ensures every score is counted exactly once.



\## API Used

\- GET  /quiz/messages  - fetches score events

\- POST /quiz/submit    - submits the final leaderboard

