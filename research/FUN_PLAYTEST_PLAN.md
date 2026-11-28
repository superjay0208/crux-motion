# Crux Motion playtest and design plan

Ricochet rehearsal, The Undertow and the two-pitch Freerider outing described below shipped in November 2026. The follow-up plan tests ordinary transfers, hand swaps, supported deadpoints and Sloper input. [Next gameplay experiments](CORE_GAMEPLAY_NEXT.md)

## Recommendation

Prototype one memorable move on Ricochet, then give that move a purpose on a wall with two solutions. Keep the smaller rehearsal and the larger adventure as distinct experiences. A player should be able to say what they intended, see the avatar do it, and decide for themselves to try again.

The current build already has 17 routes, per-hand grip input, stamina, shake-outs, a trajectory preview, apex feedback, hands-free retry, checkpoint practice and replay. All routes have scripted clears on both controllers. The newest local swing report, recorded November 12 on an earlier build, logged five catches and four slips in 21.3 seconds of active play. It also flagged 6.6 seconds when the next patch lay beyond the right arm’s reach. Those are diagnostic observations, not measures of intent or enjoyment. Begin with a fresh camera baseline. [Build validation](../validation/REPORT.md)

## Research that informs the prototypes

- Mueller and Isbister’s movement-game guidelines, refined with 14 experts, emphasize rhythm, expressiveness, fatigue and the attention required to interpret movement feedback. For a webcam player, put the important cue near the landing and give the arms somewhere to rest between attempts. [Movement-Based Game Design Guidelines](https://exertiongameslab.org/wp-content/uploads/2016/05/guidelines_hci2015.pdf)
- SKR Studio describes CRUX around individually controlled limbs, grip management, dynos and player-set climbs. Here the transferable idea is ownership of a move or a route. A compact arm sweep can carry a distinctive signature even with passive legs. [CRUX on Roblox](https://www.roblox.com/games/74351664806300/CRUX-Rock-Climbing)
- Crytek’s level designers describe chalking recognizable routes in The Climb and giving skilled players faster lines through jumps and drops. That suggests teaching a wall through its arrangement of holds, then letting the player spot a shortcut. [Crytek on level design](https://www.theclimbgame.com/blog/moving-level-design-up-in-the-climb)
- The Neon White developers repeatedly revised one short level to make the first clear readable and the optimized line worth discovering. The first replay can reveal a different solution to space the player already knows. [Developer walkthrough of Smackdown](https://gameinformer.com/feature/2022/11/16/laying-the-smackdown)
- DON’T NOD designed Jusant’s walls around choosing a path, managing effort and taking breaks. Its climbing also serves exploration. For Freerider, a hard sequence can earn a few quiet seconds to look around and see how far you have come. [Jusant’s climbing design](https://dont-nod.com/en/scaling-new-heights-learn-more-about-jusants-innovative-climbing-system/)

## 1. Rehearse a side dyno

**Prototype.** Add a rehearsal for the rightward move on Ricochet. Start with both hands on LAUNCH and let the player settle at chest height. Use the existing swing, launch window and catch rules. A miss returns to that same launch once the player signals readiness. Keep the first calibration. Reuse tracking recovery when the hands leave view. A rehearsal clear gets recorded separately from a full send.

**What makes it different.** On the result screen, draw the actual flight as a single ochre arc ending at the catch or closest approach. Give at most one correction supported by the attempt: insufficient lateral launch speed, release before momentum built, or hand passed the catch while still open. If tracking was lost around release, say so and omit the timing judgment. Let the player rest with arms down here. During the next swing, clear the previous trace.

**Test.** Compare the existing Ricochet start with the rehearsal. Capture time from confirmed retry intent to the next controllable swing, whether a player correctly explains a miss, and whether they can reproduce their catch. A promising first signal is three of five players landing the transfer twice within five attempts. If players correctly explain misses but cannot reproduce catches, revisit mapping and release timing before adding content.

## 2. Solve one wall two ways

**Prototype.** Set a short new boulder using the existing branch guidance from Split Decision. Four forgiving jugs curl beneath a roof, with a rest before the finish. From the same starting shelf, a player can swing right across the opening and grab the finishing rail in one committed move. Keep both landings in view from the decision point. Tune the jug line for a first clear and the dyno for a meaningful saving in moves.

**What makes it different.** The first clear earns a printed topo of the line actually climbed. Leave the other rail visible on that print and offer a second attempt. On a second clear, overlay the two hand-drawn lines on paper and report moves saved. Use the actual sequence and a qualifying airborne catch to identify the shortcut. A player who changes their mind halfway gets their real line drawn. Keep the live wall clear of replay avatars.

**Test.** Ask players to reach TOP once. Then let them decide whether to replay without prompting them to find a shortcut. Note who spots the rail, chooses a second attempt and uses a genuinely different sequence. Keep the fork if at least three of five voluntarily try another line. If everyone takes the dyno immediately, the lower line needs its own reason to exist, such as a comfortable rest or a satisfying cross-through.

## 3. Make Freerider feel like an ascent

**Prototype.** Link Hollow Flake and Monster Offwidth into a two-section outing. Finishing the traverse brings the player onto a ledge. Let them lower both arms while the view pulls back and the completed section inks onto Honnold’s route schematic. The wide crack is visible above. Two Jug fists start the familiar countdown into the next section. Bookmark the ledge so stopping there is a good outcome. Preserve individual route entry from the atlas.

**Art and sound.** At Hollow Flake, use a thin sunlit lip and lateral composition to draw attention to the down-and-left movement. At Monster, use a deep central shadow and opposing rims to make the squeeze readable. Play a short rock contact on the catch, then let valley wind emerge at the ledge. Use a static wide illustration for reduced motion. Keep the historical schematic and the player’s adapted hold sequence clearly labeled.

**Test.** Compare the linked version with opening the same two levels from the atlas. Ask players the next day which move and location they remember. Record whether they continue from the ledge or deliberately bookmark it. Expand to the remaining three sections only if players can distinguish the walls by what they did there and describe what the ledge added.

## First playtest

Start with the owner’s usual webcam placement and compact movements. Record Warmup Buckets for two transfers, followed by five Ricochet launches. On a miss, before showing telemetry, ask “What did you try, and what would you change?” Compare the answer with synchronized gameplay and detector output. Classify clear timing errors, clear tracking errors and ambiguous cases separately. Let the owner choose whether to take another run.

Repeat with a small mix of new and returning players. Alternate which Ricochet version comes first and offer a hands-down break between versions. Keep settings stable within each comparison. Treat the suggested counts as prototype decisions for this small group. Use voluntary replay, accurate explanations and repeatable catches together. A retry forced by lost tracking is a poor signal of enjoyment.
