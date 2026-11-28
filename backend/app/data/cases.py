from typing import Dict, List, Optional
from ..models.case import (
    CaseScenario, EvidenceItem, WitnessStatement, 
    TimelineEvent, EvidenceType, LawyerSide, TimestampNote, DifficultyLevel
)

CASES_DATABASE: Dict[str, CaseScenario] = {
    "case_trophy": CaseScenario(
        id="case_trophy",
        case_number="SCH-2026-0101",
        title="The Missing Science Fair Trophy",
        subtitle="Dispute over who took the 1st place award before assembly",
        summary="The golden 1st place trophy vanished from the science lab right before the awards ceremony. Leo Chen claims classmate Samira Patel took it because she was seen by the cabinet after the bell. Samira insists she only returned to find her science notebook, and points out that the window was left unlatched.",
        incident_type="School Disciplinary & Fairness Hearing",
        weather="Clear Sunny Afternoon",
        location="Oakridge School Science Lab 3",
        plaintiff_name="Leo Chen",
        plaintiff_role="Accusing Student (Representing Science Club)",
        plaintiff_claim="Samira was standing directly beside the trophy cabinet right after the bell rang. When I came back inside, the trophy was gone!",
        defense_name="Samira Patel",
        defense_role="Accused Student",
        defense_claim="I never touched the trophy! I forgot my blue notebook on Lab Desk 4. When I ran in, the window was wide open, and Mr. Henderson the caretaker was carrying boxes down the hall.",
        legal_principles=[
            "Presumption of Innocence: Someone is not guilty simply because they were near the scene. Proof is required.",
            "Evidence Over Assumptions: Seeing someone near a shelf does not prove they took what was on it.",
            "Checking Alternate Explanations: Before accusing someone, investigate whether anyone else moved the item."
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Hallway Camera Clip (3:18 PM)",
                exhibit_label="Exhibit A — Hallway Video Feed",
                evidence_type=EvidenceType.VIDEO,
                description="School corridor camera showing students leaving after the bell. Samira is seen leaving Lab 3 holding only a blue notebook with both hands.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:02", seconds=2.0, description="Samira enters Lab 3 empty-handed."),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Samira exits Lab 3 holding only her blue science spiral notebook. No trophy bag.", is_key_moment=True)
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Samira was holding only a thin notebook when leaving the lab, making it physically impossible for her to conceal a 14-inch metal trophy."
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="Signed Statement from Caretaker Mr. Henderson",
                exhibit_label="Exhibit B — Caretaker's Note",
                evidence_type=EvidenceType.STATEMENT,
                description="Sworn written note from school custodian Mr. Henderson explaining trophy movements.",
                timestamps=[],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Mr. Henderson confirms: 'I moved the science trophy to Principal Vance's office display case at 3:10 PM for safe keeping before assembly.'"
            ),
            EvidenceItem(
                id="EXHIBIT_C",
                title="Lab Room Log & Window Latch Report",
                exhibit_label="Exhibit C — Laboratory Inspection Sheet",
                evidence_type=EvidenceType.DIAGRAM,
                description="Classroom layout diagram showing the trophy cabinet was unlocked all morning and the window screen was open.",
                timestamps=[],
                supports_side=None,
                critical_fact="The cabinet was never locked, and multiple students passed through between 3:00 and 3:20 PM."
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WITNESS_01",
                witness_name="Mr. Arthur Henderson",
                occupation="Oakridge School Caretaker",
                testimony="I personally unlocked the glass cabinet at 3:10 PM with my master key, wrapped the gold trophy in a cloth, and carried it straight to the Principal's office. Neither student had anything to do with it missing.",
                credibility_notes="Neutral adult school staff member with zero interest in student rivalries.",
                supports_side=LawyerSide.DEFENSE
            ),
            WitnessStatement(
                id="WITNESS_02",
                witness_name="Maya Gomez",
                occupation="Science Club Member",
                testimony="I saw Samira looking flustered near the back desks, but she only picked up her blue spiral notebook and immediately walked out toward the bus loop.",
                credibility_notes="Eyewitness classmate who corroborated Samira's timeline.",
                supports_side=LawyerSide.DEFENSE
            )
        ],
        timeline=[
            TimelineEvent(time="03:00 PM", event="Final bell rings; students pack up and leave science lab."),
            TimelineEvent(time="03:10 PM", event="Mr. Henderson safely carries trophy to Principal's office."),
            TimelineEvent(time="03:17 PM", event="Samira runs back into lab to retrieve forgotten notebook."),
            TimelineEvent(time="03:25 PM", event="Leo notices empty shelf and immediately accuses Samira.")
        ],
        thumbnail_color="#f59e0b",
        difficulty_level=DifficultyLevel.BEGINNER,
        target_age_group="10+",
        hidden_ground_truth={
            "primary_at_fault": "Leo Chen (Accuser)",
            "fault_split_plaintiff_pct": 95,
            "fault_split_defense_pct": 5,
            "reasoning": "Samira Patel is completely innocent. Mr. Henderson moved the trophy to the Principal's office at 3:10 PM before Samira even entered. Leo made an unfair assumption based on proximity rather than proof."
        }
    ),

    "case_bicycle": CaseScenario(
        id="case_bicycle",
        case_number="NEI-2026-0204",
        title="The Borrowed Bicycle Dispute",
        subtitle="Disagreement over scratched paint and bent gear shifters",
        summary="Aarav loaned his mountain bike to classmate Rohan for the weekend. When returned, the gear shifter was bent and the frame was scratched. Aarav demands Rohan pay for a brand new bike. Rohan says the chain slipped on a pebble path because the gears were already loose, and that Aarav's older brother dropped the bike on Friday before the loan.",
        incident_type="Neighbor & School Property Fairness Claim",
        weather="Dry Sunny Weekend",
        location="Greenwood Community Park & Bike Path",
        plaintiff_name="Aarav Sharma",
        plaintiff_role="Bike Owner (Demanding Replacement)",
        plaintiff_claim="My bike was in mint condition when I handed it over on Friday afternoon. Rohan was reckless and broke the gears, so he should pay for a new bicycle.",
        defense_name="Rohan Verma",
        defense_role="Borrowing Friend",
        defense_claim="I was riding slowly on the paved bike path when the chain popped off. Aarav's older brother Kabir told me he wiped out on the bike Friday morning before school!",
        legal_principles=[
            "Pre-existing Damage Rule: A borrower is only responsible for damage they actually caused, not wear or damage that already existed.",
            "Proportional Fairness: You cannot demand a brand new bicycle for a scratch or a repairable chain issue.",
            "Duty to Disclose: When lending equipment, the owner must disclose known defects like loose gears."
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Bike Shop Service Ticket from Thursday",
                exhibit_label="Exhibit A — Bicycle Maintenance Receipt",
                evidence_type=EvidenceType.STATEMENT,
                description="Mechanic receipt dated Thursday noting: 'Rear derailleur cable stretched; chain slips on gear 3. Advised tune-up.'",
                timestamps=[],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="The bike shop mechanic documented that the gears were already slipping 24 hours before Rohan borrowed the bike."
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="Older Brother Kabir's Text Message",
                exhibit_label="Exhibit B — Chat Message from Kabir",
                evidence_type=EvidenceType.STATEMENT,
                description="Text message sent Friday morning: 'Hey bro, I dropped the bike on the rock curb on the way to soccer practice. Sorry!'",
                timestamps=[],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Aarav's brother explicitly confessed in writing that he dropped the bike on a rock curb before Rohan borrowed it."
            ),
            EvidenceItem(
                id="EXHIBIT_C",
                title="Park Path CCTV Recording",
                exhibit_label="Exhibit C — Park Path Video Clip",
                evidence_type=EvidenceType.VIDEO,
                description="Community park camera showing Rohan riding gently on the designated bike lane at roughly 6 mph when the chain slips off.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:03", seconds=3.0, description="Rohan pedaling slowly on flat asphalt.", is_key_moment=True),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Chain slips from gear; Rohan safely puts both feet down without crashing.", is_key_moment=True)
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Rohan did not crash or misuse the bike; he came to a controlled stop when the pre-loosened chain slipped."
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WITNESS_01",
                witness_name="Kabir Sharma",
                occupation="Aarav's Older Brother",
                testimony="I borrowed the bike Friday morning without asking. I took a hard turn near the stadium curb and dropped it onto the rocks. The scratch was from my spill, not Rohan's ride.",
                credibility_notes="Family member speaking against his brother's claim, indicating high truthfulness.",
                supports_side=LawyerSide.DEFENSE
            )
        ],
        timeline=[
            TimelineEvent(time="Thursday 4:00 PM", event="Mechanic notes slipping gear cable at neighborhood bike shop."),
            TimelineEvent(time="Friday 8:30 AM", event="Kabir drops bike on concrete rocks on way to school."),
            TimelineEvent(time="Friday 4:30 PM", event="Aarav loans bike to Rohan without mentioning loose gears."),
            TimelineEvent(time="Saturday 2:00 PM", event="Chain pops off while Rohan pedals gently in park.")
        ],
        thumbnail_color="#10b981",
        difficulty_level=DifficultyLevel.BEGINNER,
        target_age_group="10+",
        hidden_ground_truth={
            "primary_at_fault": "Aarav Sharma & Kabir Sharma",
            "fault_split_plaintiff_pct": 90,
            "fault_split_defense_pct": 10,
            "reasoning": "The gear damage and scratch happened before Rohan ever touched the bicycle. Demanding a brand new bike for pre-existing defects is completely unfair."
        }
    ),

    "case_01": CaseScenario(
        id="case_01",
        case_number="CIV-2026-0814",
        title="The Rainy Intersection",
        subtitle="Collision at 4th & Pine during heavy downpour",
        summary="A two-car collision occurred at the intersection of 4th Avenue and Pine Street during a heavy rainstorm. Plaintiff Maya Lin claims Defendant Carlos Vega disregarded a red signal. Carlos contends the yellow light was clearing and Maya initiated acceleration before her signal turned green.",
        incident_type="Intersection Right-of-Way Collision",
        weather="Heavy Rain, Wet Asphalt, Reduced Visibility",
        location="4th Avenue & Pine Street Intersection",
        plaintiff_name="Maya Lin",
        plaintiff_role="Driver of White Sedan (Northbound)",
        plaintiff_claim="Defendant blew through a solid red light at high speed, striking my vehicle just as I lawfully moved into the intersection.",
        defense_name="Carlos Vega",
        defense_role="Driver of Blue SUV (Westbound)",
        defense_claim="I was already committed to the intersection when the signal turned yellow. Slamming the brakes on slick rain-soaked pavement would have caused a dangerous skid. The Plaintiff surged forward before her light turned green.",
        legal_principles=[
            "Duty of Care: Drivers must operate vehicles with prudent caution suitable to adverse weather conditions.",
            "Yellow Light Rule (Municipal Code § 21453): A driver facing an amber signal may enter only if stopping safely is impossible due to stopping distance.",
            "Green Signal Obligation: A driver with a green light must yield to vehicles already lawfully clearing the intersection."
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Intersection Overhead CCTV (Cam #4)",
                exhibit_label="Exhibit A — Intersection CCTV",
                evidence_type=EvidenceType.VIDEO,
                description="City traffic authority camera capturing the full intersection layout, traffic signals, and vehicle trajectories during the collision.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:02", seconds=2.0, description="Westbound light turns Yellow; Carlos's blue SUV is 35 feet from stop line."),
                    TimestampNote(time_str="00:05", seconds=5.0, description="Carlos crosses stop line; yellow signal is active for 3.2 seconds.", is_key_moment=True),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Signal turns Red for Westbound; Carlos's vehicle is already inside the intersection box."),
                    TimestampNote(time_str="00:06.4", seconds=6.4, description="Maya's white sedan enters intersection box before Northbound light turns green.", is_key_moment=True),
                    TimestampNote(time_str="00:07", seconds=7.0, description="Northbound signal officially turns Green; Impact occurs in quadrant B.", is_key_moment=True),
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Carlos crossed the stop bar while the signal was yellow; Maya began accelerating into the intersection 0.6 seconds before her light turned green."
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="Plaintiff Maya Lin's Forward Dashcam",
                exhibit_label="Exhibit B — Dashboard Camera",
                evidence_type=EvidenceType.STATEMENT,
                description="High-definition dashcam mounted behind the rearview mirror of Maya Lin's white sedan recording forward road view and telemetry overlay.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:01", seconds=1.0, description="Wipers operating at high speed; visibility roughly 60 meters."),
                    TimestampNote(time_str="00:04", seconds=4.0, description="Telemetry indicates speed rises from 0 mph to 14 mph while signal facing plaintiff remains red."),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Traffic light overhead switches to Green just as blue SUV enters camera frame from left.", is_key_moment=True),
                    TimestampNote(time_str="00:07", seconds=7.0, description="Audio of horn followed by impact sound.", is_key_moment=True)
                ],
                supports_side=LawyerSide.PLAINTIFF,
                critical_fact="Maya had a green light at the exact moment of physical contact, but telemetry demonstrates early rolling start."
            ),
            EvidenceItem(
                id="EXHIBIT_C",
                title="Deposition of Witness Leo Brooks",
                exhibit_label="Exhibit C — Witness Statement",
                evidence_type=EvidenceType.STATEMENT,
                description="Sworn statement from a pedestrian waiting under an awning at the northwest corner of the intersection.",
                timestamps=[],
                supports_side=None,
                critical_fact="Witness noticed the white sedan start rolling forward while the pedestrian countdown was still at 2 seconds."
            ),
            EvidenceItem(
                id="EXHIBIT_D",
                title="Signal Timing & Wet Braking Friction Telemetry",
                exhibit_label="Exhibit D — Technical Engineering Report",
                evidence_type=EvidenceType.DIAGRAM,
                description="Municipal Department of Transportation engineering log detailing the 4.0-second yellow cycle and calculated wet asphalt stopping distance for a 4,200 lb SUV.",
                timestamps=[],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="At 30 mph on wet asphalt with 0.4 friction coefficient, safe stopping distance exceeds 88 feet. Carlos had 52 feet when light turned yellow."
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WITNESS_01",
                witness_name="Leo Brooks",
                occupation="Pedestrian / Coffee Shop Barista",
                testimony="I was standing under the bookstore awning waiting for the rain to let up. I distinctly heard the white sedan's engine rev up before the cross traffic had cleared. The blue SUV was moving fast, but it definitely didn't run a long red light.",
                credibility_notes="Neutral eyewitness with clear, unobstructed view of both traffic lights.",
                supports_side=LawyerSide.DEFENSE
            ),
            WitnessStatement(
                id="WITNESS_02",
                witness_name="Officer Ronald Vance",
                occupation="Traffic Collision Investigator",
                testimony="Upon arrival, road conditions were saturated with standing water. Both drivers were conscious. The point of impact was in the north-west quadrant of the intersection box.",
                credibility_notes="Investigating police officer; objective physical evidence reporter.",
                supports_side=None
            )
        ],
        timeline=[
            TimelineEvent(time="14:32:00", event="Heavy rain begins pooling in intersection gutters."),
            TimelineEvent(time="14:34:10", event="Carlos Vega approaches 4th Avenue at 28 mph."),
            TimelineEvent(time="14:34:12", event="Westbound signal turns amber. Distance to line: 52 feet."),
            TimelineEvent(time="14:34:15", event="Maya Lin begins rolling forward while Northbound light is still red."),
            TimelineEvent(time="14:34:16", event="Carlos's vehicle crosses into intersection."),
            TimelineEvent(time="14:34:17", event="Northbound signal turns green; vehicles collide.")
        ],
        thumbnail_color="#3b82f6",
        difficulty_level=DifficultyLevel.INTERMEDIATE,
        hidden_ground_truth={
            "primary_at_fault": "Maya Lin (Plaintiff)",
            "fault_split_plaintiff_pct": 65,
            "fault_split_defense_pct": 35,
            "reasoning": "Carlos Vega was legally entitled to clear the intersection because stopping on wet pavement within 52 feet was hazardous and would cause a hydroplane skid. Maya Lin violated the duty to yield to existing intersection traffic and prematurely jumped the green signal by over half a second."
        }
    ),

    "case_02": CaseScenario(
        id="case_02",
        case_number="CIV-2026-1192",
        title="The Highway Collision",
        subtitle="Sideswipe during merge on Highway 101 Northbound",
        summary="A side-impact collision between two passenger vehicles attempting lane maneuvers during peak afternoon traffic. Plaintiff Marcus Vance argues Defendant Elena Rostova aggressively invaded his lane. Defendant Rostova asserts Marcus accelerated purposefully to shut the door on her signaled merge.",
        incident_type="Highway Lane Change / Merge Collision",
        weather="Clear Skies, Dry Pavement, Late Afternoon Sun",
        location="Highway 101 Northbound, Milepost 24.3",
        plaintiff_name="Marcus Vance",
        plaintiff_role="Driver of Black Electric Commuter Sedan (Lane 2)",
        plaintiff_claim="I had established right-of-way in Lane 2. The Defendant abruptly veered into my lane without signaling or checking her blind spot, scraping my front quarter panel.",
        defense_name="Elena Rostova",
        defense_role="Driver of Silver Hatchback (Lane 3 merging into Lane 2)",
        defense_claim="My left turn signal was blinking for over 4 full seconds. There was an open gap of 70 feet. The moment I committed to the lane change, Marcus gunned his electric motor to block me out of pure road rage.",
        legal_principles=[
            "Safe Lane Change Rule (Vehicle Code § 22107): No person shall turn a vehicle or move right or left upon a roadway until such movement can be made with reasonable safety.",
            "Prohibition of Aggressive Obstruction: A driver shall not deliberately accelerate or close gaps to prevent a lawfully signaling vehicle from merging.",
            "Right-of-Way in Established Lane: The vehicle occupying an established lane has initial precedence, conditioned on non-negligent speed."
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Highway Gantry Surveillance Video (Mile 24.3)",
                exhibit_label="Exhibit A — Highway Surveillance Footage",
                evidence_type=EvidenceType.VIDEO,
                description="Overhead CalTrans highway monitoring camera showing overhead view of vehicles moving at highway speeds.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:03", seconds=3.0, description="Elena's silver hatchback activates left turn indicator in Lane 3.", is_key_moment=True),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Turn signal blinks 5 times; 65-foot cushion exists ahead of Marcus's black sedan."),
                    TimestampNote(time_str="00:07", seconds=7.0, description="Black sedan accelerates from 58 mph to 71 mph closing the gap rapidly.", is_key_moment=True),
                    TimestampNote(time_str="00:09", seconds=9.0, description="Side-by-side contact occurs as silver car crosses dotted lane divider.", is_key_moment=True)
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Surveillance confirms Elena signaled continuously for 4 seconds, and Marcus accelerated by 13 mph to close the merging gap."
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="Marcus Vance's Front & Side Dashcam",
                exhibit_label="Exhibit B — Dashcam Clip",
                evidence_type=EvidenceType.STATEMENT,
                description="Dual-channel forward dashcam recording Marcus's perspective and cabin audio.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:02", seconds=2.0, description="Highway traffic flowing smoothly at approximately 60 mph."),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Silver hatchback begins drifting left across lane boundary."),
                    TimestampNote(time_str="00:08", seconds=8.0, description="Audio records Marcus uttering 'Not in front of me' followed by engine whine.", is_key_moment=True)
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Audio evidence reveals Marcus explicitly intended to prevent Elena's merge by accelerating."
            ),
            EvidenceItem(
                id="EXHIBIT_C",
                title="Highway Slip Lane and Merge Diagram",
                exhibit_label="Exhibit C — Road Layout Diagram",
                evidence_type=EvidenceType.DIAGRAM,
                description="Technical schematic of Highway 101 Northbound exit 24 corridor displaying lane widths, taper lengths, and speed limits.",
                timestamps=[],
                supports_side=None,
                critical_fact="Lane 3 was a continuous cruising lane, not an ending lane, meaning Elena was performing a discretionary lane change rather than an emergency merge."
            ),
            EvidenceItem(
                id="EXHIBIT_D",
                title="Conflicting Driver Telemetry & Statements",
                exhibit_label="Exhibit D — Conflicting Witness Statements",
                evidence_type=EvidenceType.STATEMENT,
                description="Recorded interview with driver behind both vehicles (David Chen, driving commercial van).",
                timestamps=[],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="David Chen testified: 'The silver car gave plenty of notice. The EV driver took it personally and stepped on the pedal to close the door.'"
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WITNESS_01",
                witness_name="David Chen",
                occupation="Commercial Delivery Driver",
                testimony="I was right behind them in Lane 2. The silver car had its blinker on for what felt like forever. Suddenly the black EV just shot forward like a rocket. There was zero reason for him to speed up like that.",
                credibility_notes="Independent driver with rear view perspective and commercial driving credentials.",
                supports_side=LawyerSide.DEFENSE
            )
        ],
        timeline=[
            TimelineEvent(time="16:45:10", event="Elena activates left turn signal in Lane 3."),
            TimelineEvent(time="16:45:14", event="Elena begins smooth steering angle change toward Lane 2."),
            TimelineEvent(time="16:45:15", event="Marcus accelerates aggressively from 58 to 71 mph."),
            TimelineEvent(time="16:45:17", event="Vehicles sideswipe along rear passenger and front driver panels.")
        ],
        thumbnail_color="#10b981",
        difficulty_level=DifficultyLevel.INTERMEDIATE,
        hidden_ground_truth={
            "primary_at_fault": "Marcus Vance (Plaintiff)",
            "fault_split_plaintiff_pct": 80,
            "fault_split_defense_pct": 20,
            "reasoning": "Marcus Vance intentionally accelerated to cut off a driver who had properly indicated intent and possessed adequate clearance. Although Elena had a continuing duty to abort when Marcus closed in, Marcus's intentional speeding and obstruction is the overwhelming proximate cause."
        }
    ),

    "case_03": CaseScenario(
        id="case_03",
        case_number="CIV-2026-1405",
        title="The Parking Lot Incident",
        subtitle="Reverse stall exit collision in supermarket parking lot",
        summary="A low-speed collision in a grocery store parking lot between a reversing station wagon and a sedan traveling down the main aisle. Plaintiff Priya Patel argues Defendant Arthur Pendelton backed out without looking. Arthur maintains he was 80% out and stationary when Priya flew around the turn.",
        incident_type="Parking Lot Right-of-Way Collision",
        weather="Overcast, Dry, Mid-day",
        location="GreenGrocer Supermarket Main Aisle 4",
        plaintiff_name="Priya Patel",
        plaintiff_role="Driver of Red Compact Sedan (Moving through Main Feeder Aisle)",
        plaintiff_claim="I was driving down the driving lane with total right-of-way. The Defendant blind-backed out of his parking stall directly into my passenger door.",
        defense_name="Arthur Pendelton",
        defense_role="Driver of Gray Station Wagon (Reversing from Stall 42)",
        defense_claim="I had already eased out almost entirely into the aisle and brought my car to a dead stop because a shopping cart was rolling behind me. The Plaintiff whipped around the corner at more than double the posted 10 mph parking limit and sideswiped my stationary bumper.",
        legal_principles=[
            "Reversing Driver Standard (Rule of Prudent Backing): A driver backing out of an angled or perpendicular stall must yield to all vehicles traveling along the thoroughfare.",
            "Parking Lot Speed & Caution Duty: Drivers inside private commercial parking facilities must travel at safe walking-speeds (under 10 mph) and maintain a vigilant lookout for pedestrians and maneuvering vehicles.",
            "Last Clear Chance Doctrine: If a vehicle is stationary and visible, a moving driver who could easily avoid it with ordinary vigilance bears liability."
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Supermarket Exterior CCTV (Camera 12)",
                exhibit_label="Exhibit A — Parking Lot CCTV Footage",
                evidence_type=EvidenceType.VIDEO,
                description="Fixed wide-angle camera mounted on supermarket roof awning covering Aisles 3 and 4.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:03", seconds=3.0, description="Arthur's gray wagon reverse lights illuminate; vehicle inches back at 2 mph."),
                    TimestampNote(time_str="00:06", seconds=6.0, description="Arthur's car is 80% into the aisle and comes to a complete halt.", is_key_moment=True),
                    TimestampNote(time_str="00:07", seconds=7.0, description="Loose grocery cart drifts near Arthur's rear quarter."),
                    TimestampNote(time_str="00:08", seconds=8.0, description="Priya's red compact sedan turns into aisle at 23 mph (speed limit 10 mph).", is_key_moment=True),
                    TimestampNote(time_str="00:09", seconds=9.0, description="Priya glances down at phone screen on dashboard holder; collides with Arthur's stationary bumper.", is_key_moment=True)
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Arthur's vehicle had been completely stopped for 2.2 seconds before impact; Priya entered aisle at 23 mph while distracted."
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="Parked Car Storefront Dashcam",
                exhibit_label="Exhibit B — Storefront Dashcam Clip",
                evidence_type=EvidenceType.STATEMENT,
                description="Recording from a parked Tesla opposite Stall 42 with clear view of driver cabins.",
                source_url=None,
                poster_url=None,
                timestamps=[
                    TimestampNote(time_str="00:04", seconds=4.0, description="Shows gray wagon stationary across aisle."),
                    TimestampNote(time_str="00:07", seconds=7.0, description="Red sedan sweeps into frame without applying brakes until 0.4s before impact.", is_key_moment=True)
                ],
                supports_side=LawyerSide.DEFENSE,
                critical_fact="Confirms Priya did not brake upon turning corner and that gray wagon was not in motion at time of impact."
            ),
            EvidenceItem(
                id="EXHIBIT_C",
                title="Inconsistent Witness Statements (Cart Attendant vs Shopper)",
                exhibit_label="Exhibit C — Two Inconsistent Witness Accounts",
                evidence_type=EvidenceType.STATEMENT,
                description="Statements gathered on scene from cart attendant Kevin Moss and shopper Brenda Lee.",
                timestamps=[],
                supports_side=None,
                critical_fact="Shopper Brenda Lee initially claimed the wagon backed into the sedan, but cart attendant Kevin confirmed the wagon was parked waiting for his runaway cart to pass."
            ),
            EvidenceItem(
                id="EXHIBIT_D",
                title="Parking Facility Grid & Sightline Diagram",
                exhibit_label="Exhibit D — Vehicle Position Diagrams",
                evidence_type=EvidenceType.DIAGRAM,
                description="Overhead site plan showing corner blind spot created by an oversized delivery van parked in Stall 40.",
                timestamps=[],
                supports_side=LawyerSide.PLAINTIFF,
                critical_fact="The oversized delivery van created a sightline blind spot for drivers turning into Aisle 4, requiring heightened caution from anyone backing out."
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WITNESS_01",
                witness_name="Kevin Moss",
                occupation="Supermarket Courtesy Clerk / Cart Retrieval",
                testimony="I lost grip of a metal cart when the wheel jammed. The gentleman in the gray wagon saw it and stopped dead in his tracks to let it roll by. That's when the red car whipped around the corner like it was a racetrack and smacked right into him.",
                credibility_notes="Eyewitness who caused the stray cart; direct view of the accident.",
                supports_side=LawyerSide.DEFENSE
            ),
            WitnessStatement(
                id="WITNESS_02",
                witness_name="Brenda Lee",
                occupation="Shopper",
                testimony="I heard screeching tires and saw the two cars touch. I assumed the car backing up should have looked where it was going, but honestly I was loading groceries into my trunk.",
                credibility_notes="Partial eyewitness who looked after hearing tire noise.",
                supports_side=LawyerSide.PLAINTIFF
            )
        ],
        timeline=[
            TimelineEvent(time="11:15:02", event="Arthur begins creeping in reverse out of Stall 42."),
            TimelineEvent(time="11:15:06", event="Arthur observes loose cart and comes to complete stop."),
            TimelineEvent(time="11:15:08", event="Priya enters Aisle 4 at 23 mph around blind corner."),
            TimelineEvent(time="11:15:09", event="Priya collides with Arthur's stopped wagon bumper.")
        ],
        thumbnail_color="#f59e0b",
        difficulty_level=DifficultyLevel.EXPERT,
        hidden_ground_truth={
            "primary_at_fault": "Priya Patel (Plaintiff)",
            "fault_split_plaintiff_pct": 85,
            "fault_split_defense_pct": 15,
            "reasoning": "Arthur had already completed the reversing maneuver and stopped to avoid a pedestrian hazard. Priya entered a parking aisle at over double the legal speed limit while distracted by her mobile phone, violating the last clear chance doctrine and basic safety rules."
        }
    )
}

def get_all_cases() -> List[CaseScenario]:
    return list(CASES_DATABASE.values())

def get_case_by_id(case_id: str) -> Optional[CaseScenario]:
    return CASES_DATABASE.get(case_id)

def register_custom_case(case: CaseScenario) -> None:
    CASES_DATABASE[case.id] = case

def is_custom_case(case_id: str) -> bool:
    return case_id.startswith("custom_case_")

def invalidate_cases_cache() -> None:
    try:
        from ..api.cases import invalidate_cases_cache as _inv
        _inv()
    except Exception:
        pass

