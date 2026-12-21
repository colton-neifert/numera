import { playFanfare } from "./audio";
import { useGame } from "./store";
import { live } from "./world3d/live";

export type GetId = "sword" | "heart" | "container" | "mushroom" | "apple" | "rock" | "key" | "crystal" | "horse" | "axe" | "wood" | "coin" | "ocarina" | "bow" | "sling" | "boom" | "bombs" | "arrow" | "seed" | "emerald" | "ruby" | "sapphire" | "compass" | "pole" | "fish" | "cooked" | "tonic" | "waterSuit" | "heatSuit" | "lantern" | "hook" | "shield" | "treasure" | "shiny" | "nightfall" | "staff" | "crown" | "flippers" | "goggles" | "freeze" | "dragonShield" | "kite";

export const GETS: Record<GetId, { title: string; blurb: string }> = {
  waterSuit: { title: "You got the Water Suit!", blurb: "Blue-green scales. Swim as deep and as long as you like." },
  heatSuit: { title: "You got the Heat Suit!", blurb: "Red, thick and cool inside. Lava heat cannot hurt you." },
  lantern: { title: "You got the Lantern!", blurb: "It hangs on your hip and lights the dark around you." },
  sword: { title: "You got the Hero’s Sword!", blurb: "Hold it high. Tap Sword to swing." },
  shield: { title: "You got the Oakstead Shield!", blurb: "Wood and iron, with the oak on the front. Hold it up to block." },
  heart: { title: "You got a Heart!", blurb: "Your life is a little fuller." },
  container: { title: "You got a Heart Container!", blurb: "A gold heart. Your life grew — and every heart filled." },
  mushroom: { title: "You got a Heart Mushroom!", blurb: "Eat it from the backpack — one heart." },
  apple: { title: "You got an Apple!", blurb: "Eat it from the backpack — one heart." },
  rock: { title: "You got a Rock!", blurb: "Pick it up. Walk, then Throw. It cracks — a heart or rupee hides inside. Stand still and Throw to drop it." },
  key: { title: "You got a Small Key!", blurb: "It opens a locked door in this place." },
  crystal: { title: "You got a Lost Digit!", blurb: "A piece of the Vale’s unfinished count." },
  horse: { title: "You got a Horse!", blurb: "Name her. Then Ride. She is fast." },
  axe: { title: "You got the Forest Axe!", blurb: "Hold it from the backpack. Chop a tree three times. Chop the fallen log for more wood. One stack makes a fire." },
  wood: { title: "You got a Wood Bundle!", blurb: "Three logs tied up. Drop one from the backpack to build a teepee fire, or put it on a lit fire to make it bigger. Shops buy them." },
  coin: { title: "You got a Rupee!", blurb: "It clinks in your purse. Open chests and smash pots for more." },
  ocarina: { title: "You got the Reed Flute!", blurb: "People will teach you songs. Play them from the backpack." },
  bow: { title: "You got the Hero’s Bow!", blurb: "Lock, then Sword to shoot. Arrows run out. Cut grass for more." },
  sling: { title: "You got the Slingshot!", blurb: "Sword shoots a seed. Cut grass for seeds. Hold it from the backpack." },
  boom: { title: "You got the Boomerang!", blurb: "Sword throws it. It comes back. Use Lock to aim." },
  bombs: { title: "You got Bombs!", blurb: "Press B to take out a square bomb. Throw it or drop it, then blow it up. As many as you like!" },
  arrow: { title: "You got Arrows!", blurb: "For the Hero’s Bow. You can only carry so many." },
  seed: { title: "You got Deku Seeds!", blurb: "For the slingshot." },
  emerald: { title: "You got the Sun Jewel!", blurb: "The orange jewel. One of three. Take it to the old stone door on the hill." },
  ruby: { title: "You got the Fire Jewel!", blurb: "The red jewel. One of three. Take it to the old stone door on the hill." },
  sapphire: { title: "You got the Water Jewel!", blurb: "The blue jewel. One of three. Take it to the old stone door on the hill." },
  compass: { title: "You got the Hero’s Compass!", blurb: "White arrow is the way you face. Gold finds Oakstead. North stays at the top." },
  pole: { title: "You got a Fishing Pole!", blurb: "Hold it. Stand still by the pond. The line goes in. Pull when it bites." },
  fish: { title: "You caught a Fish!", blurb: "Eat it raw for one heart, or cook it on a fire — up to three at a time — for two hearts each." },
  cooked: { title: "You cooked a Fish!", blurb: "Eat it from the backpack — two hearts." },
  hook: { title: "You got the Grapple Hook!", blurb: "Put it on a C button. Aim the red laser at wood and fire: it pulls you there. It hurts enemies too." },
  treasure: { title: "You found the giant treasure!", blurb: "Tons of rupees! Your purse grew to hold 300, and it is full." },
  shiny: { title: "You got the Shiny Magic Sword!", blurb: "Hit an enemy and it freezes for a moment. Equip it from your backpack." },
  nightfall: { title: "You got Nightfall!", blurb: "A big black two-handed sword. Twice the damage, but heavy and slow, like an axe." },
  staff: { title: "You got the First Wizard’s Staff!", blurb: "Made by the first wizards. While it is in your pack, it slowly heals you." },
  crown: { title: "You got the Golden Crown!", blurb: "It just looks fancy. Wear it or take it off from your backpack." },
  flippers: { title: "You got the Swim Flippers!", blurb: "Swim faster. In deep water, hold the dive button to sink all the way to the bottom." },
  goggles: { title: "You got the Dark Goggles!", blurb: "They go on by themselves in dark places. The dark gets lighter, and hidden stones show from far away." },
  freeze: { title: "You got the Time Freezer!", blurb: "A little brass clock. It is on a C button. Press it and time stops around you for a moment. Then it winds up again." },
  dragonShield: { title: "You got the Dragon-Scale Shield!", blurb: "Sapphire gave you a shield of her own blue scales. It blocks hits, lasts a long time, and softens the hits that get past it." },
  kite: { title: "You got the Wind Kite!", blurb: "The old flyer’s kite. Run off a high edge and it pops open by itself. Steer with the stick, hold Jump to float, push down to dive." },
  tonic: { title: "You got Nana’s Drink!", blurb: "Drink it from the backpack. Every heart fills. Nana refills it for ten rupees." },
};

export function revealItem(id: GetId, fromChest = false): boolean {
  useGame.getState().discover(id);
  if (!fromChest) return false;
  live.getItem = id;
  if (id === "coin" || id === "arrow" || id === "seed" || id === "apple" || id === "mushroom" || id === "wood") playFanfare("sparkle");
  else if (id === "emerald") playFanfare("sun");
  else if (id === "ruby") playFanfare("fire");
  else if (id === "sapphire") playFanfare("water");
  else if (id === "treasure" || id === "shiny" || id === "nightfall" || id === "staff" || id === "crown") playFanfare("full");
  else if (id === "sword" || id === "shield" || id === "dragonShield" || id === "bow" || id === "boom" || id === "bombs" || id === "ocarina" || id === "flippers" || id === "goggles" || id === "freeze" || id === "kite" || id === "container" || id === "horse" || id === "key") playFanfare("full");
  else playFanfare("short");
  return true;
}