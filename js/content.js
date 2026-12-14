"use strict";
/*
  Words shared by every location: the CHEC 101 slides, the inspector's
  tools, the two visitors, the wrap-up screens and the sources.
  Each location file (js/loc-*.js) holds its own barriers and fixes.
*/
(function () {
  const AI = window.AI;

  AI.TEXT = {
    title: "Access Inspector",
    tagline: "Inspect a place for accessibility barriers. Then go through it as someone who lives with your choices.",
    rewards: [
      { id: "pet", pct: 50, name: "A pet", desc: "Adopt a dog or a cat that follows you around while you inspect." },
      { id: "kit", pct: 75, name: "Pro inspector kit", desc: "A gold Pro Inspector badge on your reports, and a bright safety vest for your pet." },
      { id: "luxury", pct: 100, name: "The penthouse", desc: "A luxury apartment to inspect, with its own barriers to find." },
    ],
    startEnergy: 10,
    costNote: "Fix costs are simplified game estimates, not real quotes. The repair bill adds them up so you can see what accessibility costs the people who manage a building.",
    disclaimer:
      "The places in this game are made up. Their names, layouts, measurements and barriers were invented for teaching, except the apartment barriers marked \"From my real audit,\" which I found at a real building. Nothing here is an inspection of a real place.",
  };

  // CHEC 101: the short lesson before the game.
  AI.SLIDES = [
    {
      title: "Why does the CHEC exist?",
      body: [
        "About 19 million people in the United States have a disability that affects how they move, see or hear (American Community Survey, 2011, as cited in the CHEC training).",
        "Barriers in buildings, like steps, heavy doors and dim halls, keep people from taking part in community life: going to work, shopping, visiting friends (Stark, Hollingsworth, Morgan & Gray, 2007).",
        "To remove barriers, someone first has to find them. That's what a checklist is for.",
      ],
      art: "people",
    },
    {
      title: "Isn't that what the ADA is for?",
      body: [
        "The Americans with Disabilities Act (1990) set rules for accessible buildings. But nobody checks most buildings ahead of time. Problems usually get fixed only after someone complains.",
        "The ADA rules are long and technical. A full ADA assessment takes training and a lot of time.",
        "People with disabilities and their families needed a quick way to find out: will this place work for me?",
      ],
      art: "law",
    },
    {
      title: "Accessible or usable?",
      body: [
        "Accessible means a place meets a standard. A doorway has 32 inches of clear width, or it doesn't. Clear width is the open space with the door swung open 90 degrees, so the door itself is usually 34 to 36 inches wide.",
        "Usable means a real person can actually use it. A bathroom can meet the standard and still be hard to use for a person of small stature who can't reach the sink.",
        "The CHEC asks one question about every place: can a person with a disability get in, do what they need to do, and get out?",
      ],
      art: "door",
    },
    {
      title: "What is the CHEC?",
      body: [
        "The Community Health Environment Checklist. It was built with people with disabilities, through interviews, focus groups and ranking which features matter most. It covers 15 kinds of places people go, including zoos.",
        "It's easy to learn. Each item is a Yes or No question. Yes and N/A score 1 point and No scores 0, and the total becomes a score from 0 to 100.",
        "It is not an ADA assessment, and it isn't meant for lawsuits. It's for knowing what to expect and what to fix.",
      ],
      art: "check",
    },
    {
      title: "Two checklists in this game",
      body: [
        "CHEC-M (Mobility): 46 items in 3 sections: entering the building, using the building, and restrooms. Think about someone who uses a wheelchair, walker or cane.",
        "CHEC-LV (Low Vision): 31 items in 4 sections: outside, inside, lighting and contrast, and customer service. Think about someone who can see some, but not clearly.",
        "In this game, each thing you inspect is tied to the real checklist item it comes from.",
      ],
      art: "two",
    },
    {
      title: "Your inspector tools",
      body: [
        "Tape measure: widths, heights and gaps. Write down the real number (\"30 inches\"), not just \"too small.\"",
        "Force gauge: hook it on a door handle and pull. Doors should open with 5 pounds or less.",
        "Light meter: measures light in lux. Hallways need more than 300 lux.",
        "Angle finder: measures slope. 1:20 (5%) counts as flat. Ramps can be up to 1:12 (8.3%).",
        "Stopwatch: elevator doors should stay open at least 10 seconds.",
      ],
      art: "tools",
    },
    {
      title: "How to inspect",
      body: [
        "Walk or roll the whole place once before you start scoring.",
        "Measure, then answer each item Yes or No. Give the place the benefit of the doubt when you're not sure.",
        "Numbers from class to keep in mind: doors at least 32 inches clear (a 34 to 36 inch door), halls at least 36 inches, ramps no steeper than 1:12, handrails on ramps that rise more than 6 inches, elevators with sounds at each floor, and signs with strong contrast and no glare.",
        "Next: a practice room to learn the controls.",
      ],
      art: "steps",
    },
  ];

  // The CHEC 101 intro "video": a short animated, captioned story shown before the slides.
  // Every line here comes from the CHEC 101 slides, the practice room or the visitor cards.
  // Each scene has a title, a description of its picture, the caption lines (beats) that
  // appear one after another, and optionally something for the player to do.
  AI.INTRO = {
    title: "Why the CHEC matters",
    kicker: "CHEC 101 · Watch first",
    transcriptLabel: "Read the whole story as text",
    scenes: [
      {
        id: "maya",
        title: "A day in Maya's life",
        alt: "Maya, a young woman in a manual wheelchair, heads toward a three-story building. A friend waves from a window on the third floor.",
        beats: [
          "Meet Maya. She's 24 and uses a manual wheelchair.",
          "Today she's visiting a friend on the third floor. Will the building be accessible for her?",
        ],
      },
      {
        id: "barriers",
        title: "The barriers",
        alt: "A side view of a hallway. Maya waits in her wheelchair in front of a narrow doorway with a small ledge at its foot. Next to it is a very steep ramp. Further along, Rosa, who has low vision, walks with a white cane through a dim hallway.",
        beats: [
          "Maya meets a 30-inch doorway, a 1-inch ledge and a steep ramp.",
          "Rosa has low vision, and her hallway is dim.",
          "Your turn: tap or press each barrier you can find.",
        ],
        activity: {
          kind: "hotspots",
          at: 2,
          label: "Barriers found",
          done: "That's all four. Each one is a No on the checklist, and each one is something a person could fix.",
          items: [
            { id: "door", label: "the narrow doorway", text: "CHEC-M #23: the doorway measures at least 32 inches wide. This one is 30." },
            { id: "ledge", label: "the ledge at the door", text: "CHEC-M #16: the threshold is flat or no more than ¼ inch high. This ledge is 1 inch, and it stops wheelchair wheels." },
            { id: "ramp", label: "the steep ramp", text: "CHEC-M #13: the slope of the ramp is no more than 1:12. This one is much steeper, too steep to push up." },
            { id: "hall", label: "the dim hallway", text: "CHEC-LV #23: the lighting in a typical hallway is greater than 300 lux. This hallway is dim." },
          ],
        },
      },
      {
        id: "cost",
        title: "What a barrier costs",
        alt: "A banner reads 19 million, over a row of people. Below it are three panels. Energy: a battery drains. Independence: Maya needs someone to help her. Belonging: Maya waits outside while friends laugh together inside.",
        note: "The 19 million figure is from the CHEC training, which cites the American Community Survey (2011). See Sources.",
        beats: [
          "About 19 million people in the U.S. have a disability that affects how they move, see or hear.",
          "Each barrier costs energy: a detour, a hard push.",
          "It costs independence: waiting for help, or giving up.",
          "And it leaves people out of work, shopping and time with friends.",
        ],
      },
      {
        id: "chec",
        title: "What the CHEC is",
        alt: "A tape measure stretches across a doorway and reads 30 inches. Beside it, a clipboard shows the checklist item: the doorway measures at least 32 inches wide. The Yes or No answer is circled No, and a red flag marks the barrier.",
        beats: [
          "The CHEC is a checklist built with people with disabilities.",
          "Measure it, check it against the item, then decide: Yes or No.",
          "Every No is a barrier someone can fix.",
        ],
      },
      {
        id: "measure",
        title: "Why measuring matters",
        alt: "A floor plan seen from above. A wall has a doorway in it. Maya's wheelchair, drawn from above with her hands on the wheels, rolls toward the gap. A slider changes the clear width of the doorway. Below 32 inches the wheelchair stops at the frame. At 32 inches or more it rolls through.",
        beats: [
          "Numbers matter. The CHEC asks for 32 inches of clear width, measured with the door open.",
          "Try it: change the clear width of the doorway.",
        ],
        activity: {
          kind: "slider",
          at: 1,
          label: "Clear width of the doorway",
          min: 28,
          max: 40,
          start: 30,
          need: 32,
          no: "Too narrow. Maya's hands and wheels hit the frame. CHEC-M #23 asks for at least 32 inches, so the answer is No.",
          yes: "She rolls through. CHEC-M #23 asks for at least 32 inches, so the answer is Yes.",
          done: "That's why the CHEC asks for numbers: two inches can decide whether Maya gets in.",
        },
      },
      {
        id: "social",
        title: "Change the building, not the person",
        alt: "The same hallway as before, with Maya and Rosa. Labels say Same Maya and Same Rosa. A button changes the building: offset hinges widen the doorway, small ramps cover the ledge, and brighter lights fill the hallway.",
        beats: [
          "Nothing about Maya or Rosa changed. Only the building.",
          "That's the social model: barriers in the environment disable people.",
          "Many fixes are cheap. Try some.",
        ],
        activity: {
          kind: "fix",
          at: 2,
          label: "Fix the building",
          on: "Offset hinges gain about 2 inches. Small ramps on both sides of the sill. Brighter lights. Same Maya, same Rosa. Accessibility is not necessarily expensive!",
          off: "Back to the barriers. Nothing about Maya or Rosa is different, only the building.",
        },
      },
      {
        id: "plan",
        title: "What you'll do",
        alt: "Three cards in a row. One, Inspect: a clipboard and a tape measure. Two, Fix: a wrench and a price tag for the repair bill. Three, Walk through: Maya and Rosa walking together.",
        beats: [
          "You'll inspect places, measure what you find, and choose fixes.",
          "Then you'll go through them as Maya and Rosa. First, a short lesson.",
        ],
      },
    ],
  };

  AI.TOOLS = {
    tape: { name: "Tape measure", does: "Width, height or distance" },
    force: { name: "Force gauge", does: "How hard a door is to open" },
    light: { name: "Light meter", does: "How bright it is, in lux" },
    angle: { name: "Angle finder", does: "How steep a slope is" },
    timer: { name: "Stopwatch", does: "How long something takes" },
    look: { name: "Look and listen", does: "Things you can see, hear or touch" },
  };
  AI.TOOL_ORDER = ["tape", "force", "light", "angle", "timer", "look"];

  AI.VISITORS = {
    maya: {
      name: "Maya",
      age: 24,
      about: "uses a manual wheelchair",
      mode: "chair",
      needs: "Level routes, curb cuts, wide doors, doors she can open, and grab bars.",
    },
    rosa: {
      name: "Rosa",
      age: 68,
      about: "has low vision and uses a white cane",
      mode: "lowvision",
      needs: "Strong contrast, readable signs, good lighting and a clear path.",
    },
  };

  AI.WRAP = {
    twoViews: {
      point: "Lived experience catches what a checklist alone can miss. That's why disabled people should be part of any inspection.",
      quote: "Nothing about us without us",
      cite: "Iezzoni & Long-Bellil, 2012",
    },
    social:
      "Nothing about Maya's or Rosa's body changed between a good visit and a bad one. Only the place changed. That's the social model of disability: people are disabled by barriers in their environment, not only by their bodies (Retief & Letsosa, 2018). A place that keeps people out cuts them off from community life.",
    tradeoff: "A cheap fix that helps both visitors usually beats an expensive fix that helps only one.",
    cheap: "Accessibility is not necessarily expensive!",
    discussion: [
      "Did being the visitor change which fixes you'd pay for? Which ones?",
      "Which barrier did you miss as the inspector, and why do you think you missed it?",
      "Which barriers were cheapest to fix? Why do you think they hadn't been fixed already?",
      "What would universal design have prevented from the start?",
      "The CHEC asks whether a place is accessible. When did you notice that a place could pass and still be hard to use?",
    ],
  };

  AI.SOURCES = [
    {
      group: "Class folder",
      items: [
        "CHEC-Mobility (CHEC-M)© checklist (revised July 23, 2014).",
        "Community Health Environment Checklist: Low Vision Impairment Specific (CHEC-LV)©.",
        "Dashner, J. CHEC Training (presentation). Program in Occupational Therapy, St. Louis. Source of the CHEC 101 slides, including the 19 million figure (American Community Survey, 2011) and Stark, Hollingsworth, Morgan & Gray (2007).",
        "My accessibility audit of an apartment building (Nov. 4, 2026).",
        "Retief, M., & Letsosa, R. (2018). Models of disability: A brief overview.",
        "Iezzoni, L. I., & Long-Bellil, L. M. (2012). Training physicians about caring for persons with disabilities: \"Nothing about us without us!\"",
      ],
    },
    {
      group: "Canvas (class readings and assignment)",
      items: [
        "Accessibility Audit assignment page, including the ADA examples: 32-inch doors, 36-inch halls, 1:12 ramps, handrails on ramps that rise more than 6 inches, audible elevator signals and high-contrast, non-glare signs. Instructor feedback: \"Accessibility is not necessarily expensive!\"",
        "Hedvall, P. O., Ståhl, A., & Iwarsson, S. (2025). Accessibility, usability and universal design – still confusing?",
      ],
    },
    {
      group: "Online",
      note: "Links checked December 13, 2026.",
      items: [
        { text: "U.S. Department of Justice. (2010). 2010 ADA Standards for Accessible Design.", url: "https://www.ada.gov/law-and-regs/design-standards/2010-stds/" },
        { text: "U.S. Department of Justice. (2010). Americans with Disabilities Act Title II regulations (state and local government, 28 CFR part 35).", url: "https://www.ada.gov/law-and-regs/regulations/title-ii-2010-regulations/" },
        { text: "U.S. Department of Justice. (2010). Americans with Disabilities Act Title III regulations (businesses and nonprofits open to the public, 28 CFR part 36).", url: "https://www.ada.gov/law-and-regs/regulations/title-iii-regulations/" },
        { text: "U.S. Department of Housing and Urban Development & U.S. Department of Justice. (2013, April 30). Joint statement: Accessibility (design and construction) requirements for covered multifamily dwellings under the Fair Housing Act. Its part on complaint deadlines was withdrawn in 2026; the building requirements it lists were not changed.", url: "https://archives.hud.gov/news/2013/JOINTSTATEMENT.pdf" },
        { text: "U.S. Access Board. (2023). Accessibility guidelines for pedestrian facilities in the public right-of-way, including accessible pedestrian signals.", url: "https://www.access-board.gov/prowag/complete.html" },
      ],
    },
  ];

  AI.LOCATIONS = AI.LOCATIONS || {};
})();
