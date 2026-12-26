/* Highway Runner: Lorry Chase — configuration & level data */
(function (HR) {
  'use strict';

  HR.CFG = {
    W: 1280, H: 720,
    LANE: 160,
    SHOULDER: 34,
    TRUCK_W: 92,
    CAB_L: 118,
    TRAILER_L: 220,
    MAX_SPEED: 295,          // world units / s  (~106 km/h)
    BASE_ACCEL: 38,          // units/s^2
    BASE_BRAKE: 58,
    ENGINE_DRAG: 3.2,
    ROLL_DRAG: 1.8,
    STEER_RATE: 4.8,
    MAX_YAW: 1.15,
    TRAILER_FOLLOW: 1.9,
    ONE_WAY: true,
    BUST_DISTANCE: 290,
    BUST_SPEED: 42,
    CAMERA_MODES: ['TOP', 'CHASE', 'CABIN', 'CINEMA']
  };

  HR.VEHICLE_LIST = [
    { id: 'cab', name: 'Scania Truck', tag: 'Heavy Tractor' },
    { id: 'veh_sport', name: 'Sport Coupe', tag: 'Fast & Agile' },
    { id: 'veh_suv', name: 'City SUV', tag: 'Balanced 4x4' },
    { id: 'veh_offroad', name: 'Offroad 4x4', tag: 'Trail Rig' },
    { id: 'veh_sedan', name: 'Highway Sedan', tag: 'Cruiser' },
    { id: 'veh_pickup', name: 'Pickup Truck', tag: 'Utility' },
    { id: 'veh_hatchback', name: 'Hatchback', tag: 'Compact' },
    { id: 'veh_coupe', name: 'Coupe GT', tag: 'Street' },
    { id: 'veh_minivan', name: 'Minivan', tag: 'Family Van' },
    { id: 'veh_wagon', name: 'Station Wagon', tag: 'Touring' }
  ];

  // Original art palettes per environment
  HR.PALETTES = {
    town:   { skyTop: '#223b57', skyBot: '#d68b5f', hillFar: '#4a5b6a', hillNear: '#33464d',
              ground: '#485a3c', groundAlt: '#3f5135', road: '#394049', roadEdge: '#8d8372',
              lane: '#e6d19c', fog: '#c98f66', night: 0.16, rain: 0 },
    highway:{ skyTop: '#1c3552', skyBot: '#9dc1d8', hillFar: '#4f6878', hillNear: '#3b5654',
              ground: '#4c603c', groundAlt: '#435536', road: '#333942', roadEdge: '#9a9180',
              lane: '#f0e3b8', fog: '#9eb8c4', night: 0, rain: 0 },
    market: { skyTop: '#3c2c3a', skyBot: '#df9d63', hillFar: '#604b55', hillNear: '#4c3c44',
              ground: '#584c3a', groundAlt: '#4c4131', road: '#3c3a3a', roadEdge: '#a68f6e',
              lane: '#e8cc8e', fog: '#cf9a6b', night: 0.22, rain: 0 },
    ghat:   { skyTop: '#244664', skyBot: '#a9c9d2', hillFar: '#4c6d75', hillNear: '#2f4d4a',
              ground: '#34563a', groundAlt: '#294730', road: '#363c44', roadEdge: '#8f8c78',
              lane: '#eddfad', fog: '#9bbcc0', night: 0, rain: 0 },
    night:  { skyTop: '#08101f', skyBot: '#1b2b42', hillFar: '#182438', hillNear: '#101a29',
              ground: '#1c2a24', groundAlt: '#17231e', road: '#252a33', roadEdge: '#5d5a50',
              lane: '#d2c28c', fog: '#152033', night: 0.72, rain: 0 },
    monsoon:{ skyTop: '#1a2733', skyBot: '#4d6470', hillFar: '#324952', hillNear: '#223840',
              ground: '#2c4a32', groundAlt: '#233d29', road: '#2b323a', roadEdge: '#6e6c62',
              lane: '#c9bf9a', fog: '#526b74', night: 0.34, rain: 0.85 },
    bridge: { skyTop: '#1d3a5a', skyBot: '#c99b7c', hillFar: '#526b7c', hillNear: '#3c5560',
              ground: '#2d5a64', groundAlt: '#27515b', road: '#343b44', roadEdge: '#b5aa95',
              lane: '#f2e6bd', fog: '#b89f8d', night: 0.1, rain: 0 },
    city:   { skyTop: '#182338', skyBot: '#707b8e', hillFar: '#323d4f', hillNear: '#252e3d',
              ground: '#3b403e', groundAlt: '#323735', road: '#2e333c', roadEdge: '#8f8b82',
              lane: '#e6d9a8', fog: '#627084', night: 0.45, rain: 0 },
    toll:   { skyTop: '#2a3d55', skyBot: '#d3a27a', hillFar: '#5a636c', hillNear: '#424c54',
              ground: '#47583e', groundAlt: '#3d4d35', road: '#363b44', roadEdge: '#9e9482',
              lane: '#f0dfae', fog: '#bd9b80', night: 0.12, rain: 0 },
    port:   { skyTop: '#0c1730', skyBot: '#5b4560', hillFar: '#24304a', hillNear: '#18233a',
              ground: '#2a3640', groundAlt: '#23303a', road: '#282e37', roadEdge: '#938c7e',
              lane: '#e8d39c', fog: '#3c3855', night: 0.62, rain: 0.25 },
    mountain_3d: { skyTop: '#1d4468', skyBot: '#b6d3e6', hillFar: '#4c6573', hillNear: '#334d47',
              ground: '#3a4a34', groundAlt: '#31402c', road: '#363b42', roadEdge: '#8a8274',
              lane: '#e6d8a8', fog: '#a6c2d1', night: 0, rain: 0 }
  };

  HR.LEVELS = [
    {
      id: 0, name: 'Town Run', place: 'THIRUVANANTHAPURAM OUTSKIRTS',
      env: 'town', lanes: 2, distance: 900, traffic: 0, parTime: 72,
      cargo: 'Sealed Customs Files', load: 0.55, startWanted: 1,
      brief: 'Arjun is hauling sealed customs clearance files to Vizhinjam Port. A tip-off has painted him as a smuggler. A single police jeep has picked up his tail on the town road — keep the lorry moving and reach the first checkpoint.',
      news: {
        headline: 'HIGHWAY CHASE AFTER CUSTOMS TIP-OFF',
        story: 'Police say a Container Corporation lorry left the odd-road depot under suspicion of carrying contraband. The driver, identified as Arjun Nair, denies the allegations and claims the sealed manifest proves his cargo is legitimate. Traffic has been warned to clear the NH corridor.',
        ticker: 'POLICE ALERT // LORRY REGISTRATION KL-01-HR-447 // DO NOT APPROACH // CUSTOMS REFUSES COMMENT //',
        time: '17:42 IST'
      }
    },
    {
      id: 1, name: 'National Highway', place: 'NH 66 / KOLLAM stretch',
      env: 'highway', lanes: 3, distance: 1100, traffic: 0, parTime: 82,
      cargo: 'Spice Chamber Samples', load: 0.65, startWanted: 2,
      brief: 'Two jeeps now shadow the lorry on the fast highway. Lane discipline and a steady speed will keep the trailer stable.',
      news: {
        headline: 'TWO JEEPS JOIN PURSUIT ON NH 66',
        story: 'Witnesses report a high-speed pursuit involving a heavily loaded lorry and two police jeeps near Kollam. Officers attempted a routine interception; the driver failed to stop, citing a fear of tampered evidence. Barricades are being prepared further south.',
        ticker: 'NH 66 PARTIALLY BLOCKED // COMMUTERS ADVISED TO USE SERVICE ROADS // RAIN LIKELY BY EVENING //'
      }
    },
    {
      id: 2, name: 'Market Crawl', place: 'KOTTAYAM MARKET ROAD',
      env: 'market', lanes: 2, distance: 1000, traffic: 0, parTime: 95,
      cargo: 'Ayurvedic Consignment', load: 0.8, startWanted: 3,
      brief: 'Barricades at the market approaches. Thread the narrow lanes, use the horn, and do not let the police box you in.',
      news: {
        headline: 'BARRICADES UP AS CHASE ENTERS MARKET DISTRICT',
        story: 'Police have thrown up temporary barricades across the Kottayam market road to halt the fleeing lorry. Shopkeepers were asked to shut shutters as autos and buses scrambled for side lanes. The driver insists the seal on his container is intact.',
        ticker: 'MARKET ROAD CLOSED // BARRICADE WARNING // 3-STAR ALERT // WITNESSES REPORT AIR HORN //'
      }
    },
    {
      id: 3, name: 'Ghat Descent', place: 'KUTHIRAN GHAT PASS',
      env: 'ghat', lanes: 2, distance: 1200, traffic: 0, parTime: 100,
      cargo: 'Sealed Timber Pallets', load: 0.95, startWanted: 3,
      brief: 'A loaded lorry on a winding ghat: brake early, steer gently, and watch the trailer swing on every bend.',
      news: {
        headline: 'PURSUIT REACHES THE GHAT BENDS',
        story: 'The chase has climbed into the ghat section where sharp curves and a heavy load have slowed the lorry to a crawl. Police say an intercept team is waiting at the base. The customs file is reportedly still aboard.',
        ticker: 'GHAT ROAD: CAUTION // HEAVY VEHICLE RESTRICTIONS // POLICE CONVOY IN PURSUIT //'
      }
    },
    {
      id: 4, name: 'Night Relay', place: 'ALAPPUZHA BYPASS / AFTER DARK',
      env: 'night', lanes: 3, distance: 1250, traffic: 0, parTime: 95,
      cargo: 'Port Manifest Boxes', load: 0.7, startWanted: 4,
      brief: 'Spike strips have been reported on the bypass. Switch on the headlights, watch the shoulder, and duck into a fuel station hideout if the busted meter climbs.',
      news: {
        headline: 'SPIKE STRIPS DEPLOYED AFTER DARK',
        story: 'Authorities have laid spike strips along the Alappuzha bypass as the pursuit enters its fourth hour. Streetlights are sparse and visibility is poor. Unconfirmed reports say the lorry ducked through a fuel station exit before rejoining the road.',
        ticker: '4-STAR ALERT // NIGHT INTERCEPTION // SPIKE STRIP WARNING // HEADLIGHTS REQUIRED //'
      }
    },
    {
      id: 5, name: 'Monsoon Run', place: 'CHENGANNUR / HEAVY RAIN',
      env: 'monsoon', lanes: 2, distance: 1300, traffic: 0, parTime: 110,
      cargo: 'Waterproof Evidence Cases', load: 0.75, startWanted: 4,
      brief: 'Monsoon rain cuts grip and braking. Use the wipers, ease off the brakes, and keep the trailer straight through standing water.',
      news: {
        headline: 'MONSOON SQUALL HITS PURSUIT CORRIDOR',
        story: 'Torrential rain has reduced visibility across the Chengannur stretch. Police say the slick road has forced them to keep distance, while the lorry continues south with its cargo unopened. Roadblocks remain in place at every toll entry.',
        ticker: 'RED RAIN ALERT // REDUCED GRIP // WIPERS ADVISED // 4-STAR PURSUIT //'
      }
    },
    {
      id: 6, name: 'The Causeway', place: 'VIZHINJAM APPROACH BRIDGE',
      env: 'bridge', lanes: 3, distance: 1150, traffic: 0, parTime: 90,
      cargo: 'Customs Seal Archive', load: 0.85, startWanted: 4,
      brief: 'No side roads on the causeway. Police are coordinating a rolling block — pick your lane early and keep momentum.',
      news: {
        headline: 'CHASE MOVES ONTO THE CAUSEWAY',
        story: 'With no escape routes on the bridge, officers are attempting a rolling blockade to slow the lorry before it reaches the port approach. A police helicopter has been requested to track the vehicle from above.',
        ticker: 'CAUSEWAY RESTRICTED // NO SHOULDER // ROLLING BLOCK IN PROGRESS //'
      }
    },
    {
      id: 7, name: 'City Grid', place: 'THIRUVANANTHAPURAM CITY',
      env: 'city', lanes: 3, distance: 1350, traffic: 0, parTime: 105,
      cargo: 'Original Shipping Ledger', load: 0.65, startWanted: 5,
      brief: 'A helicopter spotlight now tracks the truck through the city. Use tunnels and fuel-station cut-throughs to shake the pursuit.',
      news: {
        headline: 'HELICOPTER SPOTLIGHT LOCATES LORRY',
        story: 'A police helicopter has joined the chase over the city, flooding the lorry with a spotlight. Despite five-star alert, the driver has refused to pull over, insisting the port authority will confirm the manifest once he arrives.',
        ticker: '5-STAR ALERT // AIR SUPPORT ACTIVE // TUNNEL EXIT MONITORED // PORT AUTHORITY STATEMENT PENDING //'
      }
    },
    {
      id: 8, name: 'Toll Plaza', place: 'VIZHINJAM TOLL GATE',
      env: 'toll', lanes: 3, distance: 1100, traffic: 0, parTime: 95,
      cargo: 'Customs Seal Archive', load: 0.8, startWanted: 5,
      brief: 'The toll plaza is the last choke point. Spike strips, barricades and cruisers are all in play — keep speed and protect the cargo.',
      news: {
        headline: 'TOLL PLAZA LOCKDOWN ATTEMPTED',
        story: 'Officers converged on the Vizhinjam toll plaza in an attempt to box in the lorry. Eyewitnesses describe a determined driver forcing through a gap between barricades, with less than two kilometres remaining to the port gate.',
        ticker: 'TOLL PLAZA CLOSED // SPIKE STRIPS CONFIRMED // FINAL INTERCEPTION ATTEMPT //'
      }
    },
    {
      id: 9, name: 'Final Port Run', place: 'VIZHINJAM PORT / GATE 4',
      env: 'port', lanes: 3, distance: 1500, traffic: 0, parTime: 112,
      cargo: 'Proof of Innocence', load: 0.9, startWanted: 5,
      brief: 'Everything is on the line. Reach Gate 4 with the cargo intact before the intercept squad stops you. The truth is in the back of the lorry.',
      news: {
        headline: 'FINAL STAND-OFF AT PORT GATE 4',
        story: 'The lorry has entered the port access road with every unit in pursuit. Customs officials have confirmed they will inspect the sealed manifest on arrival. Arjun Nair radioed: "I am not running from the law — I am running to the truth."',
        ticker: 'PORT GATE 4 // ALL UNITS CONVERGING // CUSTOMS INSPECTION ON ARRIVAL // END OF PURSUIT //'
      }
    },
    {
      id: 10, name: 'Mountain Road 3D', place: '3D SCANNED MOUNTAIN PASS',
      env: 'mountain_3d', isMap3D: true, lanes: 2, distance: 5000, traffic: 0, parTime: 300,
      cargo: 'Free Roam', load: 0.4, startWanted: 1,
      brief: 'Free-roam 3D scanned Mountain Road. Drive any car or truck freely across the terrain.',
      news: {
        headline: 'MOUNTAIN PASS OPEN FOR FREE ROAM',
        story: 'The scenic mountain pass is clear for heavy trucks and passenger cars.',
        ticker: 'MOUNTAIN ROAD 3D // FREE ROAM // DRIVE ANYWHERE //'
      }
    }
  ];

  HR.GARAGE_ITEMS = [
    { key: 'fuel', name: 'Diesel Refill', desc: 'Top up the tank for the next run.', kind: 'consume', max: 100 },
    { key: 'engine', name: 'Engine Overhaul', desc: 'Restores power and reduces wear.', kind: 'repair', max: 100 },
    { key: 'tyres', name: 'Tyre Replacement', desc: 'Better grip, fewer blowouts on spikes.', kind: 'repair', max: 100 },
    { key: 'brakes', name: 'Brake Service', desc: 'Shorter stopping distance under load.', kind: 'repair', max: 100 },
    { key: 'body', name: 'Bodywork Repair', desc: 'Patch panels and straighten the chassis.', kind: 'repair', max: 100 },
    { key: 'up_engine', name: 'Turbo Tune', desc: 'Upgrade: stronger pulling power.', kind: 'upgrade', ref: 'engine', max: 4 },
    { key: 'up_brakes', name: 'Air Brake Kit', desc: 'Upgrade: stronger retardation.', kind: 'upgrade', ref: 'brakes', max: 4 },
    { key: 'up_tyres', name: 'Radial Tyres', desc: 'Upgrade: grip and spike resistance.', kind: 'upgrade', ref: 'tyres', max: 4 },
    { key: 'up_suspension', name: 'Heavy Suspension', desc: 'Upgrade: less trailer swing and cargo damage.', kind: 'upgrade', ref: 'suspension', max: 4 },
    { key: 'up_tank', name: 'Auxiliary Tank', desc: 'Upgrade: larger fuel capacity.', kind: 'upgrade', ref: 'tank', max: 4 }
  ];
})(window.HR);
