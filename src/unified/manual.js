// How to use ELIO, written for the person using it: what to do in a day,
// a week, a month and a year, and what each action updates elsewhere. The
// app shows it in Preferences. It names buttons and pages exactly as the
// screens do, so a change to a label on a screen is a change here too.
//
// A section is a title, a lead sentence and blocks. A block is one of:
//   { h }                    a subheading
//   { p }                    a paragraph
//   { steps: [[name, text]] } numbered steps
//   { points: [[name, text]] } unordered points
//   { rows: [[title, text, note?]] } a list of named things
//   { go: [page, section, label] }   a button that opens that page
export const manual = (year) => [
  {
    id: "start",
    chip: "Start",
    title: "How ELIO is laid out",
    lead: "ELIO works when you record a few things as they happen and let it work out the rest. This guide follows that rhythm: what to do in a day, a week, a month and a year, and what each action updates elsewhere.",
    blocks: [
      { h: "The five tabs" },
      {
        rows: [
          [
            "Today",
            "Everything for the selected day: essentials, the next block, water, spending, tasks and bills due.",
          ],
          [
            "Train",
            "Workouts and what they add up to.",
            "Workout · Progress · Library",
          ],
          [
            "Money",
            "Spending against budget, income, accounts, savings and tithe.",
            "Overview · Budgets · Activity · Wealth",
          ],
          [
            "Goals",
            "What you are working toward and the habits behind it.",
            "Focus · Habits · Goals",
          ],
          [
            "Life",
            "The year as a whole: pillars, trips, calendar and reviews.",
            year + " · Atlas · Calendar · Reviews",
          ],
        ],
      },
      {
        p: "Habits, blocks and goals are named here as the app first sets them up. Once you edit your plan, yours may read differently; the steps stay the same.",
      },
      { h: "The top bar, on every page" },
      {
        points: [
          [
            "The date",
            "opens Choose day, with Previous and Next. Everything you record goes on the selected day, so this is how you fill in a day you missed. A day starts at 04:00, so a late night still belongs to the day before.",
          ],
          [
            "Quick add",
            "(the plus) reaches the six most common entries from anywhere: Expense, Water, Task, Workout, Body check-in and Income.",
          ],
          [
            "Preferences",
            "(the gear) holds your account, your plan, daily settings, money set-up, backup, this guide and the app version.",
          ],
        ],
      },
    ],
  },
  {
    id: "day",
    chip: "Day",
    title: "A normal day",
    lead: "A normal day never leaves the Today tab. You tick each block of Your day as it happens, log the workout, add water and record what you spend.",
    blocks: [
      { go: ["Today", "", "Open Today"] },
      { h: "What Today shows" },
      {
        points: [
          [
            "The greeting card",
            "shows the day, your essentials count (for example 2 of 5) and Up next, the block that is due now with its main button.",
          ],
          [
            "Still open today",
            "lists essentials whose time has passed without a tick. Tap one to tick it.",
          ],
          [
            "Hydration and Food",
            "are the two small cards. Food shows what is left of today’s share of the month’s food budget, and turns to an amount over when you pass it.",
          ],
          [
            "Your day",
            "is the full timeline. Blocks marked Essential count toward the day's score; the others do not.",
          ],
          [
            "Supporting habits",
            "are tracked beside the day and never count against it.",
          ],
          ["Tasks and This month", "(bills still to pay) sit below."],
        ],
      },
      { h: "Morning" },
      {
        steps: [
          [
            "Morning prayer.",
            "Tap its circle in Your day. The essentials count on the greeting card goes up.",
          ],
          [
            "Workout.",
            "Tap Start workout on the Up next card. Each exercise opens with its sets; tap Apply suggestion to fill the suggested weight, then Log on each set as you finish it. The rest timer starts by itself after each set.",
          ],
          [
            "During the workout.",
            "Demo plays the movement in 3D when you are unsure of it. Replace swaps an exercise for today only. Add exercise adds one for this session without changing your program. Save & resume later keeps a half-done session.",
          ],
          [
            "Finish workout.",
            "This ticks the Workout essential for you. You never tick it by hand.",
          ],
          [
            "Missed workout.",
            "In V4.2, Train → Workout shows missed workouts from the last seven days. Start today counts the session today and keeps the planned date in history. Use Log for the original date if you trained then. For older workouts, use the date picker. Strength and cardio on one date count as one active day.",
          ],
          ["Cook breakfast.", "Tap its circle. It is a weekday habit."],
          [
            "Bible reading.",
            "Tap the block to open Today's reading with the day's passages, then Mark as read. Days you missed wait under Catch up.",
          ],
          [
            "Asleep before 10.",
            "If you did not tick Lights out the night before, Today asks about last night until noon. Answer Yes or No.",
          ],
        ],
      },
      { h: "During the day" },
      {
        steps: [
          [
            "Water.",
            "Tap the plus on the Hydration card each time you finish a glass. One tap adds one serving. The minus takes one off.",
          ],
          [
            "Spending.",
            "Tap the plus on the Food card when you pay for something, whatever it is for. Pick the category, then the item, type the amount and Save expense. The notice shows what is left in that category.",
          ],
          [
            "Tasks.",
            "Tap Task to add one. A task with no date goes to the Inbox. Tick it when done.",
          ],
        ],
      },
      { h: "Evening" },
      {
        steps: [
          [
            "Study blocks.",
            "On German or Build the app, tap Log. Start timer runs a session; Add minutes manually records one you already did. The block shows the week's total.",
          ],
          [
            "Wind down and Lights out.",
            "Tick each as you do it. Wind down records Evening prayer and Lights out records Asleep before 10, the last two essentials of the day.",
          ],
          [
            "Last look.",
            "Check Still open today on the greeting card. Anything listed there is an essential not yet recorded.",
          ],
        ],
      },
      { h: "When the day goes off plan" },
      {
        points: [
          [
            "Busy day",
            "(above Your day) swaps the workout for Active recovery and hides the study blocks, so the day stays achievable. Restore day brings the full plan back.",
          ],
          [
            "A day you did not record:",
            "tap the date in the top bar, choose Previous, and fill it in. Yesterday's ticks, water, expenses and workout all go on that day.",
          ],
          [
            "A rest or light day:",
            "the Up next button reads Mark done, not Start workout.",
          ],
        ],
      },
    ],
  },
  {
    id: "week",
    chip: "Week",
    title: "A normal week",
    lead: "Once a week, spend about ten minutes looking at what the daily ticks added up to and setting up the week ahead. Sunday evening fits, since the week starts on Monday.",
    blocks: [
      {
        steps: [
          [
            "Read the week.",
            "Open Life → Reviews → Week. Each habit shows days kept against days due, and each study block shows minutes against its target.",
          ],
          [
            "Fix what you forgot to tick.",
            "Open Goals → Habits. The grid shows every habit for the seven days, with the date under each weekday. Tap a circle to correct a day. A logged workout is the one thing you correct in Train, not here.",
          ],
          [
            "See the trend.",
            "Under the grid, Consistency draws each week as a share of what it asked for, for all essentials or one habit. Train → Progress has the same chart for training days.",
          ],
          [
            "Check training balance.",
            "Open Train → Progress. The muscle map shades each muscle by the sets it received this week, and Not trained lists what the week missed. Switch to 4 weeks to see whether a gap is a pattern.",
          ],
          [
            "Check the lifts.",
            "Still on Progress, Main lifts shows each lift's estimated one-rep max and its change since the first session. A lift that has gone flat for several weeks is the one to adjust.",
          ],
          [
            "Plan next actions.",
            "Open Goals → Focus. Current focus holds up to three goals. Open a goal and add its next actions as tasks with dates, so they appear on Today on the right day.",
          ],
          [
            "Count what you finished.",
            "A goal with a number to reach, such as six books, sits under Counting on Goals → Focus. Tap its plus when you finish one, name it if you like, and it is added to the goal's list with its date. Quick add → Goal progress does the same from any page.",
          ],
          [
            "Log a step on any other goal.",
            "Open the goal and tap Log what I did for something already done, or add a task for what comes next. When the goal itself is reached, tap Mark achieved.",
          ],
          [
            "Clear the task list.",
            "Open Goals → Goals and scroll to Tasks. Give Inbox tasks a date, and re-date or delete anything overdue.",
          ],
          [
            "Glance at money.",
            "Open Money → Overview. Flexible budget left and the per-day figure tell you whether to slow down. A category past its limit shows in red with Over by and its amount.",
          ],
          ["Sunday meal prep.", "Tick it in Goals → Habits once it is done."],
        ],
      },
      { go: ["Life", "Reviews", "Open the review"] },
      { go: ["Goals", "Habits", "Open Habits"] },
      { go: ["Train", "Progress", "Open Progress"] },
    ],
  },
  {
    id: "month",
    chip: "Month",
    title: "A normal month",
    lead: "A month has three money moments: payday, the bills and transfers that follow it, and closing the month. Between them, the daily expense entries are all Money needs.",
    blocks: [
      { go: ["Money", "Overview", "Open Money"] },
      { h: "Payday" },
      {
        steps: [
          [
            "Record the salary.",
            "Open Money → Overview and tap Income (or Quick add → Income). Salary is already selected. Type the exact amount received and pick the account it landed in.",
          ],
          [
            "Check the month it counts toward.",
            'A salary recorded in the last 7 days of a month is for the month ahead. Today and Money ask for it by name ("Enter February salary"), and the sheet says which month it counts toward. The money is in your account from the day it arrived; its tithe, savings and budget belong to that month. Switch the month on the sheet for the odd case, such as back pay, and record it before you close the month that is ending.',
          ],
          [
            "Read the allocation.",
            "The sheet shows Tithe · 10% of the amount you typed, a suggested figure To savings (what is left after bills, spending limits and the operating buffer), and Left after allocation. Change the savings figure if you want a different amount.",
          ],
          [
            "Tap Confirm receipt & allocation.",
            "The tithe is now held for church, the savings are set aside toward the annual goal, and the month's plan in Money → Budgets switches from your expected salary to the amount you recorded.",
          ],
        ],
      },
      {
        p: "Allocation only labels money inside your accounts. Nothing moves until you move it at the bank.",
      },
      { h: "After payday" },
      {
        steps: [
          [
            "Transfer to savings.",
            "When you make the bank transfer, record it with Move → Between accounts, from your salary account to your savings account. Savings totals do not change; only where the money sits.",
          ],
          [
            "Pay the fixed bills.",
            "Today → This month lists each bill still to pay. Tap one, confirm the amount and account, and Save expense. Money → Overview shows the total under Fixed bills still to pay.",
          ],
          [
            "A bill that came in under plan.",
            "If a bill was planned at 900 and you paid 870, open the bill's group in Money → Overview and tap Paid in full. The month settles at the amount paid.",
          ],
          [
            "Send the tithe.",
            "Open Money → Wealth, find Tithe · 10% and tap Pay. The sheet shows Held for church; confirm the amount and the account it leaves from.",
          ],
          [
            "Pay the credit card.",
            "Tap Move → Pay card. The sheet shows what is owed on the card. Card purchases counted against the budget on the day you made them, so paying the card does not count twice.",
          ],
        ],
      },
      { h: "Through the month" },
      {
        points: [
          [
            "Watch the headline.",
            "Money → Overview leads with Flexible budget left and a per-day figure. That per-day figure covers every flexible budget together; the Food card on Today follows the food budget alone.",
          ],
          [
            "Open a category group",
            "to see each item as spent / planned. An item past its limit turns red with Over by.",
          ],
          [
            "Change a budget.",
            "In V4.2, open Money → Budgets → Edit monthly plan. In Reserves, Balance previews how much protected savings to release for this month. Review the amount and save to confirm. In Original, tap a budget group to edit it directly.",
          ],
          [
            "Change an item.",
            "Manage categories adds an item, and tapping an existing one renames it, changes it between Flexible, Fixed bill and Expense only, or archives it.",
          ],
          [
            "Money that will come back.",
            "A trip expense marked Reimbursable or Deposit waits under Awaiting settlement on Overview. When the money returns, tap it and Record settlement.",
          ],
          [
            "Amounts are hidden by default.",
            "Tap the eye in the top bar to show balances; they hide again after a minute and when you leave the app. Preferences → Money → Keep amounts visible turns hiding off.",
          ],
        ],
      },
      { h: "Closing the month" },
      {
        steps: [
          [
            "Open the review.",
            "In the first days of the next month, open Money → Overview, tap Previous month beside the month name to go back to the month just ended, and tap Review & close.",
          ],
          [
            "Enter verified balances.",
            "The sheet shows what ELIO expects in each account. Type what your bank shows. Any difference is recorded as an explicit adjustment, so the books match reality from here on.",
          ],
          [
            "Assign the surplus.",
            "If the month ended with money unspent, Assign surplus to savings adds it to the annual goal.",
          ],
          [
            "Tick Confirm balances and adjustments, then tap Verify & close month.",
            "The month is locked. Starting balances can no longer be changed once any month is closed.",
          ],
          [
            "Read the month.",
            "Life → Reviews → Month shows each habit's days kept, study minutes against target and flexible spending for the month.",
          ],
        ],
      },
    ],
  },
  {
    id: "year",
    chip: "Year",
    title: "A normal year",
    lead: "A year has a set-up in January, a few adjustments along the way, and a handover into the next year. ELIO keeps each year's plan separate, so changing next year never rewrites this one.",
    blocks: [
      { h: "Before the first day" },
      {
        p: "Do these once, before you start recording. Each is a row in Preferences unless noted.",
      },
      {
        steps: [
          [
            "Starting balances",
            "(Money). Enter what each account holds on 1 January, then how much of that is savings carried over and how much is tithe still to give. The tithe appears as Held for church; the rest is free to spend.",
          ],
          [
            "Expected income & savings",
            "(Money). Set the monthly take-home salary, the annual savings goal and any expected bonus by month. These are estimates and never post to your accounts.",
          ],
          [
            "Expense categories",
            "(Money). Check each item's name and whether it is a fixed bill or a spending limit.",
          ],
          [
            "Habits & essentials",
            "(Your plan). Confirm which habits count as essentials, their weekdays and weekly targets.",
          ],
          [
            "Daily rhythm",
            "(Your plan). Set the time of each block in Your day and which habit it ticks.",
          ],
          [
            "Pillars and Goals",
            "(Your plan). Name the year's pillars and the goals under them. Each goal says how it is measured: next actions, a number to reach, or what the app already records. It carries an emblem picked from its name, which you can change.",
          ],
          [
            "Water goal and serving",
            "(Daily). Set the daily goal and the size of one tap.",
          ],
          [
            "Training plan.",
            "In Train → Workout, tick the plan to follow. Edit program changes each day: add an exercise, remove one, move it up or down, and set its sets, reps and rest. A workout already started keeps the exercises it began with.",
          ],
          [
            "Trips and holidays.",
            "Add known trips in Life → Atlas. Check Life → Calendar for public holidays and add your own days off with Edit. On a holiday or day off that falls on a weekday, Your day follows Saturday’s blocks; habits keep their own days.",
          ],
        ],
      },
      { h: "Through the year" },
      {
        points: [
          [
            "Each quarter,",
            "open Life → Reviews → Quarter, then Life → " +
              year +
              ". Tap each pillar on the focus map and tick the milestones you have reached.",
          ],
          [
            "Savings outlook",
            "in Money → Wealth shows Saved to date, the December prediction and the gap to your goal. Tap an annual commitment to include or leave out its cost, and use Simulate a withdrawal before a large purchase.",
          ],
          [
            "Change a habit or goal when life changes.",
            "Use the same editors as in January. A change applies from today; earlier days keep the score they had.",
          ],
          [
            "Retire a habit you have stopped.",
            "It leaves Today and the weeks ahead, keeps its history, and can be restored.",
          ],
          [
            "Check for a new version",
            "now and then: Preferences → About → Check for update.",
          ],
        ],
      },
      { go: ["Life", "Year", "Open the focus map"] },
      { go: ["Money", "Wealth", "Open Savings outlook"] },
      { h: "Starting the next year" },
      {
        steps: [
          [
            "Preview it in December.",
            "Preferences → Your plan → Next year shows what will carry over.",
          ],
          [
            "Close December",
            "as you close any month, so the closing balances are verified.",
          ],
          [
            "Start the year.",
            "From 1 January, Today shows that the year has ended with a Start button. The sheet reviews the year, then asks which unfinished goals to carry over, your new salary, savings goal and annual commitments.",
          ],
          [
            "What carries over by itself:",
            "habits (not retired ones), the daily rhythm, pillars, open tasks, trips not yet taken, and account balances including savings and tithe held. Training history, body progress and exercises continue unbroken.",
          ],
          [
            "Work through the Set up card",
            "on Today. It links to each part of the new plan worth reviewing. Add the new year's days off in Life → Calendar, since they do not carry over.",
          ],
          [
            "The finished year",
            "stays readable under Preferences → Your plan → Years. Nothing in it can be changed. Go back is offered until you record your first entry in the new year.",
          ],
        ],
      },
    ],
  },
  {
    id: "events",
    chip: "Events",
    title: "When something happens",
    lead: "Each of these is occasional, so the steps are easy to forget. Find the event and follow it.",
    blocks: [
      {
        cases: [
          [
            "A trip is planned",
            "Life → Atlas → Trip",
            "Enter the destination and the country. Open the trip to set its dates and personal budget.",
            "A dot appears on the map. The budget is reserved in the savings forecast.",
          ],
          [
            "You are getting ready for a trip",
            "The trip → Plan this trip",
            "Day plan lists what to do on each day once the dates are set. Bookings keeps flights, stays and tickets with their confirmation numbers; tick each when booked. Packing is a list to tick off, which can start from the basics or from another trip’s list.",
            "The trip’s card says what is still open. In the last week it also appears on Today, and on a trip day Today shows that day’s plan. A booking’s cost becomes an expense only when you record it from the booking.",
          ],
          [
            "You spend on a trip",
            "The trip → + Trip expense",
            "Record it and choose the funding: Personal, Allowance, Reimbursable, Company or Deposit.",
            "Personal counts against your budget. Reimbursable and Deposit wait under Awaiting settlement.",
          ],
          [
            "The trip is over",
            "The trip",
            "Tick Visited and Save trip.",
            "The country counts toward your countries goal, whose number you can change under Edit this goal. No task or tally is needed for it.",
          ],
          [
            "A trip is cancelled",
            "The trip → Remove trip",
            "First undo its expenses or change them to Everyday in Money → Activity.",
            "The unspent budget returns to the December prediction.",
          ],
          [
            "Training away from home",
            "The trip → Training plan during this trip",
            "Pick a second program, such as a hotel routine. Shown once you have more than one program.",
            "Today and Train use that program on the trip's dates.",
          ],
          [
            "A day off work",
            "Life → Calendar → Edit",
            "Enter a name, the first day and, for a longer break, the last day. Tap Add day off.",
            "The day shows in red in the calendar.",
          ],
          [
            "A new exercise",
            "Train → Library → Exercise",
            "Name it, then pick its main muscle, equipment and how it is logged (weight × reps, reps only or timed).",
            "It can be added to a program or a workout and counts in the muscle map.",
          ],
          [
            "How a lift is done",
            "Train → Library → an exercise, or Demo during a workout",
            "A 3D demo plays the movement. Drag to turn it, slow it to half speed, or pick a common mistake to see it beside the correct form. 3D demo in the exercise's sheet changes which demo it uses, switches it off, or changes the body shown.",
            "A demo downloads the first time you open it and then plays without a connection. It is a reference for the movement, not coaching.",
          ],
          [
            "The program changes",
            "Train → Workout → Edit program",
            "Change days, exercises, sets and reps.",
            "Future workouts follow it. Logged sessions stay as they were.",
          ],
          [
            "A body check-in",
            "Train → Progress → Body progress",
            "Fill any of Weight, Waist and Body fat, then Save check-in.",
            "The card shows the change since the last check-in and draws the trend.",
          ],
          [
            "A bonus or other income",
            "Money → Income",
            "Choose Bonus or the type that fits, then the amount. Other income has a switch for whether it was earned.",
            "Tithe is set aside on earned income. The month's plan does not change; only Salary moves it.",
          ],
          [
            "A habit changes",
            "Preferences → Habits & essentials",
            "Edit, add or retire.",
            "Applies from today. Past scores stay.",
          ],
          [
            "A mistake in an entry",
            "Money → Activity",
            "Tap the entry, then Edit expense or Undo this entry. Search this month finds it.",
            "Budgets and balances are recalculated.",
          ],
          [
            "A new phone",
            "The app's address in Safari",
            "Sign in, then add it to the Home Screen.",
            "Your account syncs down. No transfer is needed.",
          ],
          [
            "A backup",
            "Preferences → Backup → Export private backup",
            "Save the file somewhere private, monthly or before a big change.",
            "Restore your backup brings the whole account back from that file.",
          ],
          [
            "A mistake to undo",
            "Preferences → Backup → Automatic copies",
            "Pick a copy by its date and choose Restore this copy.",
            "ELIO keeps a copy about once a week on its own. Restoring one replaces the account on all devices; what you had is copied first.",
          ],
          [
            "An update",
            "The Update ready notice, or Preferences → About",
            "Tap to refresh. About shows the version and when it was built.",
            "You get the newest version. Data is untouched.",
          ],
          [
            "No connection",
            "Anywhere",
            "Keep recording as usual.",
            "The top bar reads Offline · on device. Entries sync when you are back online and the bar returns to Synced.",
          ],
        ],
      },
    ],
  },
  {
    id: "links",
    chip: "Links",
    title: "What updates what",
    lead: "You record each thing once and ELIO carries it to every place that depends on it. Knowing these links tells you what never needs a second entry.",
    blocks: [
      {
        rows: [
          [
            "Finish a workout",
            "The Workout essential for the day · the week strip in Train · the muscle map · Main lifts · Consistency · workout history · the sessions count on your strength goal",
          ],
          [
            "Tick an essential",
            "The essentials count on the greeting card · Still open today · the Habits grid and its Consistency chart · the day's mark in the Calendar · Reviews",
          ],
          [
            "Mark the reading as read",
            "The Bible reading essential · your place in the reading plan · the reading goal",
          ],
          [
            "Log study minutes",
            "The block's weekly total on Today · Learning this week in Goals → Focus · hours logged on the goal · Reviews",
          ],
          [
            "Tick a goal's next action",
            "The goal's progress, which is counted from its next actions and logged time",
          ],
          [
            "Count one toward a goal",
            "The goal's number and its list of what was counted · Counting in Goals → Focus · the goal's line in Goals → Goals and in the year review",
          ],
          [
            "Mark a goal achieved",
            "The goal's line everywhere it is listed · the year review, where it is not carried over unasked",
          ],
          [
            "Add an expense",
            "What is left in its category · Flexible budget left · the per-day figure on Today · the account's balance · Activity",
          ],
          [
            "Pay by credit card",
            "All of the above on the day of purchase · Unsettled purchases in Wealth, until you record Pay card",
          ],
          [
            "Record your salary",
            "Tithe held for church · savings set aside · the month's plan in Budgets · Savings outlook",
          ],
          [
            "Send the tithe",
            "Held for church goes down · the account's balance goes down",
          ],
          [
            "Close a month",
            "Verified balances · any adjustment · surplus added to savings · the month locked",
          ],
          [
            "Add or change a trip",
            "The map in Atlas · the savings forecast · the training plan on its dates · the Visit three countries goal once visited",
          ],
          [
            "Edit a habit, block, pillar or goal",
            "Today, Goals, Life and Reviews from that day on. Earlier days keep their scores.",
          ],
        ],
      },
      {
        p: "Two things stand alone by design. Water changes only the Hydration card, and supporting habits are tracked beside the day without affecting the essentials score.",
      },
    ],
  },
  {
    id: "busy",
    chip: "Two-minute day",
    title: "The two-minute day",
    lead: "On a day with no time, three things keep ELIO accurate; everything else can wait for the weekly review.",
    blocks: [
      {
        steps: [
          [
            "Tap Busy day",
            "above Your day if the plan is not realistic. The workout becomes Active recovery and the study blocks drop out.",
          ],
          [
            "Tick the essentials",
            "in Your day as they happen: five taps across the day. If you trained, Finish workout makes one of those ticks for you.",
          ],
          [
            "Record each expense when you pay.",
            "It is the one entry you cannot rebuild from memory a week later. Quick add → Expense reaches it from any page.",
          ],
        ],
      },
      { h: "What can safely wait" },
      {
        points: [
          ["Water and supporting habits", "do not affect the day's score."],
          [
            "Study minutes",
            "can be added afterwards with Add minutes manually.",
          ],
          ["Tasks", "can be sorted in the weekly review."],
          ["Body check-ins", "are worth doing about once a month, not daily."],
          [
            "A whole missed day",
            "can be filled in later: tap the date in the top bar and choose Previous.",
          ],
        ],
      },
      { go: ["Today", "", "Open Today"] },
    ],
  },
];
