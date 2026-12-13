"use strict";
/*
  Access Inspector: game content.

  Everything players read, every cost and every right answer lives in this
  file, so you can change the game without touching game.js.

  - Costs are in dollars. Energy costs are whole numbers.
  - "works: true" means the fix removes the barrier for Phase 2.
  - Marker x/y are percentages across/down the room picture.
  - To use a real photo for a room, add  photo: "images/parking.jpg"  to that
    room below and put the file in an images/ folder. Then move the marker
    x/y numbers so the circles sit on the right spots.
*/

const DO_NOTHING = { id: "none", label: "Do nothing", cost: 0, works: false };

window.GAME_DATA = {
  title: "Access Inspector",
  tagline:
    "Inspect an apartment building for accessibility barriers. Then walk through it as someone who has to live with your choices.",
  basedOn:
    "The building is based on my accessibility audit of University Square Apartments. Maya and Rosa are fictional.",
  budget: 5000,
  startEnergy: 10,
  costNote:
    "Fix costs are simplified game estimates to balance the budget. They are not real quotes.",
  aiCredit:
    "AI credit: Claude, an AI assistant made by Anthropic, helped turn my design document into this game's code and drew the room pictures. The game design, the barriers, the costs and the audit findings are my own.",

  /* ---------------------------------------------------------------- rooms */
  rooms: [
    {
      id: "parking",
      name: "Parking and sidewalk",
      where: "in the parking lot",
      p1: "Start where visitors arrive: the parking lot and the sidewalk to the front door.",
      alt: "Drawing of the building's parking lot and the public sidewalk. A car is parked in an accessible space with a narrow striped aisle beside it. A newspaper box sits at the bottom of a curb cut, and the sidewalk has wide cracks.",
      spots: ["aisle", "curb", "sidewalk"],
    },
    {
      id: "entrance",
      name: "Front entrance",
      where: "at the front entrance",
      p1: "Next, check the front entrance.",
      alt: "Drawing of the front entrance. A clear glass door is set into a clear glass wall, and their frames are the same silver color. The ground is level with the door, with no steps. The door has a pull handle and no push-button opener.",
      spots: ["level", "heavydoor", "glassdoor"],
    },
    {
      id: "lobby",
      name: "Lobby and elevator",
      where: "in the lobby",
      p1: "Inside, check the lobby and the elevator.",
      alt: "Drawing of the lobby. A table stacked with packages narrows the path to the elevator to 30 inches. The elevator has steel doors, and a button panel beside it has raised numbers and Braille.",
      spots: ["braille", "elevdoors", "table"],
    },
    {
      id: "hallway",
      name: "Hallway and signs",
      where: "in the 3rd-floor hallway",
      p1: "Take the elevator to the 3rd floor and check the hallway.",
      alt: "Drawing of a dim 3rd-floor hallway with dark walls and apartment doors on both sides. Small, low-contrast unit numbers are mounted high above each door. A red fire-extinguisher cabinet sticks out from the wall at chest height.",
      spots: ["signs", "lighting", "cabinet"],
    },
    {
      id: "bathroom",
      name: "Apartment bathroom",
      where: "in the bathroom",
      p1: "Last, check the bathroom in a 3rd-floor apartment. Every unit on this floor has the same layout.",
      alt: "Drawing of an apartment bathroom. The doorway on the left is narrow, marked 30 inches. The walls beside the toilet are bare. A wall-mounted sink on the right has open space underneath.",
      spots: ["bathdoor", "grabbars", "sink"],
    },
  ],

  /* ---------------------------------------------------------------- spots */
  spots: {
    /* Room 1: Parking and sidewalk */
    aisle: {
      name: "Accessible parking space",
      short: "Narrow parking aisle",
      inspect: "Inspect the parking space",
      marker: { x: 27.5, y: 56 },
      see: "The building has one accessible parking space, with a striped access aisle beside it. You measure the space and the aisle together: 12 feet across.",
      checklist: [
        { id: "CHEC-M #3", text: "At least one of the marked accessible spaces measures a total width of 16 feet (parking space and access aisle)." },
      ],
      barrier: true,
      affects: ["maya"],
      fixes: [
        {
          id: "restripe", label: "Restripe the aisle", cost: 300, works: true,
          smooth: { maya: "The wide, freshly striped aisle stays clear. You open your door all the way and move into your wheelchair easily." },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          text: "Before you can get out, another car pulls in close beside you, over the narrow aisle. You can't open your door wide enough to move into your wheelchair.",
          options: [
            { label: "Wait for the driver to come back", cost: 2 },
            { label: "Ask a stranger to help back your car out", cost: 1, help: "in the parking lot" },
          ],
        },
      },
      who: "landlord",
      whoWhy: "The landlord owns the parking lot, including the striping.",
    },

    curb: {
      name: "Curb cut",
      short: "Blocked curb cut",
      inspect: "Inspect the curb cut",
      marker: { x: 49.4, y: 74 },
      see: "A curb cut ramps from the parking-lot driveway up to the public sidewalk. A newspaper box sits at the bottom of the ramp.",
      checklist: [
        { id: "CHEC-M #6", text: "Curb cuts are free of obstacles or barriers (e.g., parked car, leaf pile, newspaper box)." },
      ],
      barrier: true,
      affects: ["maya", "rosa"],
      fixes: [
        {
          id: "movebox", label: "Move the newspaper box", cost: 0, works: true,
          smooth: {
            maya: "The curb cut is clear. You roll up onto the sidewalk without slowing down.",
            rosa: "The curb cut is clear, and the newspaper box is out of your way. You walk on without a bump.",
          },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          text: "The newspaper box blocks the curb cut. There's no other ramp up onto the sidewalk.",
          options: [{ label: "Roll down the driveway, into traffic", cost: 2 }],
        },
        rosa: {
          text: "You don't see the newspaper box on the curb cut, and you walk right into it.",
          options: [{ label: "Rub your bruised shin and keep going", cost: 1 }],
        },
      },
      who: "city",
      whoWhy: "The curb cut is part of the public sidewalk, so the city is responsible for keeping it clear.",
    },

    sidewalk: {
      name: "Sidewalk to the entrance",
      short: "Cracked sidewalk",
      inspect: "Inspect the sidewalk",
      marker: { x: 80, y: 90 },
      audit: "From my real audit",
      see: "The sidewalk to the front entrance has wide cracks. One slab has heaved up about an inch above the next one.",
      checklist: [
        { id: "CHEC-M #9", text: "The route to the accessible entrance is free of loose gravel, debris, large cracks, and uneven pavement." },
        { id: "CHEC-LV #4", text: "The most accessible pathway has a stable, firm, slip-resistant surface AND is free of cracks measuring 1/4 inch or higher." },
      ],
      barrier: true,
      affects: ["maya", "rosa"],
      fixes: [
        {
          id: "patch", label: "Patch the sidewalk", cost: 1500, works: true,
          smooth: {
            maya: "The patched sidewalk is smooth and even. You roll right along.",
            rosa: "The new pavement is smooth and even. You walk at your normal pace.",
          },
        },
        {
          id: "report", label: "Report it to the city", cost: 0, works: false,
          note: "City repairs can take months.", status: "Reported to the city",
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          text: "Your front caster catches in a crack, and your chair nearly tips forward.",
          options: [{ label: "Back up and find another way", cost: 2 }],
        },
        rosa: {
          text: "Your foot catches on the raised edge of a slab, and you trip.",
          options: [{ label: "Slow down and feel ahead with your cane", cost: 2 }],
        },
      },
      who: "city",
      whoWhy: "Public sidewalks are usually the city's job. In some cities, though, property owners have to repair the sidewalk in front of their building.",
    },

    /* Room 2: Front entrance */
    level: {
      name: "Path to the front door",
      short: "Level entrance",
      inspect: "Inspect the path to the door",
      marker: { x: 33.8, y: 93 },
      audit: "From my real audit",
      see: "The path from the sidewalk to the front door is flat. There are no steps or curbs at the door.",
      checklist: [
        { id: "CHEC-M #8", text: "At least one entrance is level with pathway (no curbs/steps) OR has a ramp or working lift." },
      ],
      barrier: false,
      fixes: [{ id: "ramp", label: "Build a ramp", cost: 1200, works: false }, DO_NOTHING],
      normal: {
        maya: "The entrance is level. You roll straight up to the door.",
        rosa: "There are no steps to find or trip on. You walk straight up to the door.",
      },
    },

    heavydoor: {
      name: "Front door",
      short: "Heavy front door",
      inspect: "Inspect the front door",
      marker: { x: 54.5, y: 56 },
      audit: "From my real audit",
      see: "You pull the front door open with a force gauge. It takes about 12 pounds of force, and there's no push-button opener.",
      checklist: [
        { id: "CHEC-M #18", text: "The entrance door can be opened using the strength of only 2 fingers (5 lbs of force or less)." },
      ],
      barrier: true,
      affects: ["maya"],
      fixes: [
        {
          id: "opener", label: "Install an automatic opener", cost: 2500, works: true,
          smooth: { maya: "You press the big push button. The door swings open automatically, and you roll right in." },
        },
        {
          id: "closer", label: "Adjust the door closer", cost: 150, works: true,
          smooth: { maya: "The door is light now. You push it open with one hand and roll in." },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          text: "You pull hard, but the door is too heavy to open from your chair.",
          options: [
            { label: "Wait for someone to come out", cost: 2, help: "at the front door" },
            { label: "Call your friend to come down", cost: 1, help: "at the front door" },
          ],
        },
      },
      who: "landlord",
      whoWhy: "The front door is part of the building, which the landlord controls.",
    },

    glassdoor: {
      name: "Glass door and wall",
      short: "Glass door that blends in",
      inspect: "Inspect the glass door",
      marker: { x: 25, y: 38 },
      see: "The front door is clear glass, set into a wall of clear glass. The door frame and the wall frames are the same silver color.",
      checklist: [
        { id: "CHEC-LV #10", text: "The doors are automatic, OR there is contrast between the wall and the door or between the wall and the doorframe." },
      ],
      barrier: true,
      affects: ["rosa"],
      fixes: [
        {
          id: "decal", label: "Add a contrast decal strip", cost: 50, works: true,
          smooth: { rosa: "A bright stripe across the glass shows exactly where the door is. You find the handle right away." },
        },
        DO_NOTHING,
      ],
      encounter: {
        rosa: {
          text: "You can't tell the door from the wall, and you walk into the glass.",
          options: [{ label: "Feel along the wall for the handle", cost: 2 }],
        },
      },
      who: "landlord",
      whoWhy: "The entrance is part of the building, which the landlord controls.",
    },

    /* Room 3: Lobby and elevator */
    braille: {
      name: "Elevator buttons",
      short: "Elevator buttons and chime",
      inspect: "Inspect the elevator buttons",
      marker: { x: 87, y: 43 },
      audit: "From my real audit",
      see: "The elevator buttons have raised numbers and Braille. A chime sounds when the car stops at a floor.",
      checklist: [
        { id: "CHEC-LV #14", text: "Audible signals are provided at each elevator entrance to indicate which car is answering a call, AND audible signals are provided as the car passes or stops at a floor (tone or verbal announcement of floor)." },
        { id: "CHEC-LV #15", text: "All elevator control buttons are designated by Braille or by raised characters to the left of the button." },
      ],
      barrier: false,
      fixes: [{ id: "panel", label: "Replace the button panel", cost: 800, works: false }, DO_NOTHING],
      normal: {
        rosa: "You feel the Braille on the buttons and press 3. A chime tells you when you reach your floor.",
      },
    },

    elevdoors: {
      name: "Elevator doors",
      short: "Fast elevator doors",
      inspect: "Inspect the elevator doors",
      marker: { x: 69, y: 41 },
      audit: "From my real audit",
      see: "You time the elevator doors. They start closing 4 seconds after they open, and they don't reliably reopen when someone is in the way.",
      checklist: [
        { id: "CHEC-M #27", text: "The elevator doors remain open at least 10 seconds OR reopen if blocked by an object/person." },
      ],
      barrier: true,
      affects: ["maya", "rosa"],
      fixes: [
        {
          id: "timer", label: "Adjust the door timer", cost: 200, works: true,
          smooth: {
            maya: "The doors wait for you. You roll in without rushing.",
            rosa: "The doors stay open long enough. You step in without rushing.",
          },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          text: "The elevator doors start closing before you're all the way in.",
          options: [
            { label: "Press the button again and hurry", cost: 1 },
            { label: "Wait for the next car", cost: 2 },
          ],
        },
        rosa: {
          text: "The elevator doors start closing before you're inside.",
          options: [
            { label: "Press the button again and hurry", cost: 1 },
            { label: "Wait for the next car", cost: 2 },
          ],
        },
      },
      who: "landlord",
      whoWhy: "The landlord maintains the elevator.",
    },

    table: {
      name: "Package table",
      short: "Package table in the path",
      inspect: "Inspect the path past the package table",
      marker: { x: 31, y: 66 },
      see: "A table piled with packages sits in the lobby. The path between the table and the wall is 30 inches wide.",
      checklist: [
        { id: "CHEC-M #28", text: "All public pathways (halls, aisles, etc.) and spaces within the facility are at least 36 inches wide." },
        { id: "CHEC-M #30", text: "Public spaces and pathways to access materials and services are clear and unobstructed by chairs, displays, or merchandise." },
      ],
      barrier: true,
      affects: ["maya", "rosa"],
      fixes: [
        {
          id: "movetable", label: "Move the table", cost: 0, works: true,
          smooth: {
            maya: "The package table is against the wall now. The path is wide, and you roll straight to the elevator.",
            rosa: "The lobby path is wide open. You walk straight to the elevator.",
          },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          text: "Your chair won't fit through the 30-inch gap beside the package table.",
          options: [{ label: "Ask someone to move the table", cost: 1, help: "in the lobby" }],
        },
        rosa: {
          text: "You bump into the package table, and a box falls to the floor.",
          options: [{ label: "Keep going", cost: 1 }],
        },
      },
      who: "landlord",
      whoWhy: "The lobby is a common area that the landlord controls.",
    },

    /* Room 4: Hallway and signs */
    signs: {
      name: "Unit numbers",
      short: "Small, high unit numbers",
      inspect: "Inspect the unit numbers",
      marker: { x: 87, y: 27.5 },
      see: "The unit numbers are small, thin, gray letters on a beige plate, mounted above each door about 7 feet up.",
      checklist: [
        { id: "CHEC-LV #17", text: "Signs inside the building are located at eye level (4.5–6 feet, or 54–72 inches) AND are written in a large, simple, bold font AND contain contrast (dark background with light text or light background with dark text)." },
      ],
      barrier: true,
      affects: ["rosa"],
      fixes: [
        {
          id: "newsigns", label: "Put up new signs", cost: 400, works: true,
          smooth: { rosa: "Big, bold numbers at eye level. You spot 3B from down the hall." },
        },
        DO_NOTHING,
      ],
      encounter: {
        rosa: {
          text: "The unit numbers are tiny and too high to read. You can't find unit 3B.",
          options: [
            { label: "Use your phone's magnifier at every door", cost: 1 },
            { label: "Knock on doors and ask", cost: 2, help: "finding the right door" },
          ],
        },
      },
      who: "landlord",
      whoWhy: "Hallway signs are in a common area that the landlord controls.",
    },

    lighting: {
      name: "Hallway lighting",
      short: "Dim hallway",
      inspect: "Inspect the hallway lighting",
      marker: { x: 50, y: 11 },
      audit: "From my real audit",
      see: "The hallway walls are painted a dark color, and the lights are dim. Your light meter reads 120 lux.",
      checklist: [
        { id: "CHEC-LV #23", text: "The lighting level in a typical hallway is greater than 300 lux." },
      ],
      barrier: true,
      affects: ["rosa"],
      fixes: [
        {
          id: "led", label: "Install brighter LED fixtures", cost: 300, works: true,
          smooth: { rosa: "The hallway is bright now. You can see the doors, the floor and the walls clearly." },
        },
        DO_NOTHING,
      ],
      encounter: {
        rosa: {
          text: "In the dim hallway, the walls, the floor and the doors blur together.",
          options: [{ label: "Move slowly along the wall", cost: 2 }],
        },
      },
      who: "landlord",
      whoWhy: "Hallway lighting is in a common area that the landlord controls.",
    },

    cabinet: {
      name: "Fire-extinguisher cabinet",
      short: "Cabinet sticking into the hall",
      inspect: "Inspect the fire-extinguisher cabinet",
      marker: { x: 30, y: 48 },
      see: "A fire-extinguisher cabinet sticks 8 inches out from the wall at chest height. There's nothing on the floor below it.",
      checklist: [
        { id: "CHEC-LV #13", text: "The pathway is at least 3 feet (36 inches) wide, AND any objects posted on walls above waist level (27 inches) protrude no more than 4 inches into the pathway, AND headroom is maintained at 80 inches." },
      ],
      barrier: true,
      affects: ["rosa"],
      fixes: [
        {
          id: "recess", label: "Recess the cabinet into the wall", cost: 250, works: true,
          smooth: { rosa: "The fire-extinguisher cabinet sits flush with the wall now. Nothing sticks out." },
        },
        {
          id: "planter", label: "Put a planter underneath so a cane finds it", cost: 75, works: true,
          smooth: { rosa: "Your cane taps the planter under the fire-extinguisher cabinet, so you step around it." },
        },
        DO_NOTHING,
      ],
      encounter: {
        rosa: {
          text: "Your cane sweeps right under the fire-extinguisher cabinet, and you hit your shoulder on it.",
          options: [{ label: "Keep going, hurt", cost: 2 }],
        },
      },
      who: "landlord",
      whoWhy: "The hallway is a common area that the landlord controls.",
    },

    /* Room 5: Apartment bathroom */
    bathdoor: {
      name: "Bathroom doorway",
      short: "30-inch bathroom door",
      inspect: "Inspect the bathroom doorway",
      marker: { x: 12, y: 45 },
      see: "With the door open, the bathroom doorway measures 30 inches wide.",
      checklist: [
        { id: "CHEC-M #39", text: "Entrance and stall doorways measure at least 32 inches wide." },
      ],
      barrier: true,
      affects: ["maya"],
      fixes: [
        {
          id: "widen", label: "Widen the doorway", cost: 1500, works: true,
          smooth: { maya: "The doorway is wide. You roll into the bathroom easily." },
        },
        {
          id: "hinges", label: "Install offset hinges (gains about 2 inches)", cost: 100, works: true,
          smooth: { maya: "The offset hinges swing the door out of the way. The doorway is just wide enough, and you roll through." },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          blocking: true,
          text: "The bathroom doorway is only 30 inches wide. Your wheelchair doesn't fit.",
          options: [
            { label: "Transfer to a desk chair with your friend's help", cost: 3, help: "in the bathroom" },
            { label: "Leave without reaching your goal", leave: "Maya couldn't get into the bathroom and went home before dinner." },
          ],
        },
      },
      who: "landlord",
      whoWhy: "The landlord owns the building, including the units. The law card below asks what the law says about changes inside a unit.",
    },

    grabbars: {
      name: "Walls by the toilet",
      short: "No grab bars",
      inspect: "Inspect the walls by the toilet",
      marker: { x: 65, y: 50 },
      see: "The walls beside the toilet are bare. There are no grab bars.",
      checklist: [
        { id: "CHEC-M #42", text: "Grab bars are mounted on two sidewalls close to the toilet." },
      ],
      barrier: true,
      affects: ["maya"],
      fixes: [
        {
          id: "bars", label: "Install grab bars", cost: 250, works: true,
          smooth: { maya: "There are grab bars beside the toilet. You transfer safely, on your own." },
        },
        DO_NOTHING,
      ],
      encounter: {
        maya: {
          blocking: true,
          text: "There are no grab bars by the toilet. You can't transfer from your chair to the toilet safely on your own.",
          options: [
            { label: "Ask your friend to help, giving up your privacy", cost: 2, help: "in the bathroom" },
            { label: "Skip it and leave", leave: "Maya couldn't use the bathroom safely and went home before dinner." },
          ],
        },
      },
      who: "landlord",
      whoWhy: "The landlord owns the building, including the units. The law card below asks what the law says about changes inside a unit.",
    },

    sink: {
      name: "Sink",
      short: "Sink with knee space",
      inspect: "Inspect the sink",
      marker: { x: 84, y: 53 },
      see: "The sink is mounted on the wall with open space underneath. The bottom of the sink is 29 inches above the floor.",
      checklist: [
        { id: "CHEC-M #43", text: "There is clear space under the sink for knee clearance (i.e., not a vanity style) and the bottom of the sink (excluding pipes) measures at least 29 inches from the floor." },
      ],
      barrier: false,
      fixes: [{ id: "newsink", label: "Replace the sink", cost: 400, works: false }, DO_NOTHING],
      normal: {
        maya: "The sink has open space underneath. You roll right up and wash your hands.",
      },
    },
  },

  /* ------------------------------------------------------------- visitors */
  visitors: {
    maya: {
      name: "Maya",
      age: 24,
      about: "Uses a manual wheelchair.",
      goal: "Get to a friend's 3rd-floor apartment and use the bathroom before dinner.",
      needs: "Level routes, wide doors, a working elevator and grab bars.",
      intro: "You're Maya. You're 24, and you use a manual wheelchair. Your friend lives on the 3rd floor and invited you to dinner.",
      route: [
        { room: "parking", text: "You drive to University Square Apartments and pull into the accessible parking space.", spots: ["aisle", "curb", "sidewalk"] },
        { room: "entrance", text: "You roll up to the front entrance.", spots: ["level", "heavydoor"] },
        { room: "lobby", text: "Inside, you head across the lobby to the elevator.", spots: ["table", "elevdoors"] },
        { room: "hallway", text: "The elevator opens on the 3rd floor. The hallway is wide and level, and your friend waves you in from their doorway.", spots: [] },
        { room: "bathroom", text: "Dinner smells great. Before you eat, you head to the bathroom.", spots: ["bathdoor", "grabbars", "sink"] },
      ],
      success: "Maya reached her friend's apartment and used the bathroom on her own before dinner.",
      successHelp: "Maya reached her friend's apartment but needed help",
      missSuffix: "before dinner",
      failByRoom: {},
    },
    rosa: {
      name: "Rosa",
      age: 68,
      about: "Has low vision.",
      goal: "Find unit 3B and tour it as a possible new home.",
      needs: "Contrast, readable signs, good lighting and a clear path.",
      intro: "You're Rosa. You're 68, you have low vision, and you use a white cane. Unit 3B is for rent, and you're meeting the leasing agent there for a tour.",
      route: [
        { room: "parking", text: "You get off the bus and walk toward the building, past the parking lot.", spots: ["curb", "sidewalk"] },
        { room: "entrance", text: "You reach the front of the building.", spots: ["level", "glassdoor"] },
        { room: "lobby", text: "Inside, you make your way across the lobby to the elevator.", spots: ["table", "elevdoors", "braille"] },
        { room: "hallway", text: "The elevator opens on the 3rd floor. Now you need to find unit 3B.", spots: ["lighting", "cabinet", "signs"] },
        { room: "bathroom", title: "Unit 3B", text: "The leasing agent shows you around unit 3B: the kitchen, the bedroom and the bathroom. It's empty and ready for a new tenant.", spots: [] },
      ],
      success: "Rosa found unit 3B on her own and toured it.",
      successHelp: "Rosa found unit 3B and toured it, but needed help",
      missSuffix: "without seeing unit 3B",
      failByRoom: { hallway: "Rosa couldn't find unit 3B and went home." },
    },
  },

  /* ------------------------------------------------------------- wrap-up */
  twoViews: {
    point: "Lived experience catches what a checklist alone can miss. That's why disabled people should be part of any inspection.",
    quote: "Nothing about us without us",
    cite: "Iezzoni & Long-Bellil, 2012",
  },

  insights: {
    social: "Nothing about Maya's or Rosa's body changed between a good visit and a bad one. Only the building changed. That's the social model of disability: people are disabled by barriers in their environment, not only by their bodies (Retief & Letsosa, 2018). A building that keeps people from visiting friends or finding a home cuts them off from community life.",
    tradeoff: "A cheap fix that helps both visitors usually beats an expensive fix that helps only one.",
  },

  law: {
    prompt: "Laws don't fix barriers by themselves, but they decide who has to. Which laws do you think apply to an apartment building like this one? Would the answer be the same for the lobby, a common area, and your friend's bathroom, inside a unit?",
    hint: "Laws to look up: the Fair Housing Act, the Americans with Disabilities Act (ADA) and Section 504 of the Rehabilitation Act. Search HUD's website for \"Fair Housing Act accessibility requirements\" to see which parts of a building each one covers.",
    lawButton: "A law can require a fix, but a person or an agency still has to make it. Who would do the work here?",
  },

  discussion: [
    "Did being the visitor change which fixes you'd pay for? Which ones?",
    "Which barrier did you miss as the inspector, and why do you think you missed it?",
    "Which barriers were cheapest to fix? Why do you think they hadn't been fixed already?",
    "What would universal design have prevented from the start?",
  ],

  sources: [
    {
      group: "Class folder",
      items: [
        "CHEC-Mobility (CHEC-M)© checklist (revised July 23, 2014).",
        "Community Health Environment Checklist: Low Vision Impairment Specific (CHEC-LV)©.",
        "My Accessibility Audit of University Square Apartments (Nov. 4, 2026).",
        "Retief, M., & Letsosa, R. (2018). Models of disability: A brief overview.",
        "Iezzoni, L. I., & Long-Bellil, L. M. (2012). Training physicians about caring for persons with disabilities: \"Nothing about us without us!\"",
      ],
    },
    {
      group: "Canvas (class readings and assignment)",
      items: [
        "Accessibility Audit assignment page, including the instructor's ADA examples: 32-inch doors, 36-inch halls and 1:12 ramps.",
        "Hedvall, P. O., Ståhl, A., & Iwarsson, S. (2025). Accessibility, usability and universal design – still confusing?",
      ],
    },
    {
      group: "Online",
      items: [
        // TODO before presenting: add the exact URL and the date you accessed it.
        "U.S. Department of Justice. (2010). 2010 ADA Standards for Accessible Design. ada.gov.",
        // TODO before presenting: replace with the exact HUD page title, URL and access date.
        "U.S. Department of Housing and Urban Development (HUD). Fair Housing Act accessibility requirements. hud.gov.",
      ],
    },
  ],
};
