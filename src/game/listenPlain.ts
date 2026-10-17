/**
 * Run 90 (Payton's rule): plain words for the Listen (Q) lines. A 10-year-old should get every line, and it
 * should help when it can. Keys are the exact old lines as written in the game code; the bubble shows the value
 * instead (companion.listenLine). Lines already plain are not listed, and story dialogue / NPC talk is left alone.
 * Built from every string that reaches live.listen (scripts/listen-lines.test.mjs checks the keys still exist).
 */
export const LISTEN_PLAIN: Record<string, string> = {
  "Just the empty spot now. Someone was kind to you here.":
    "Nothing is here now. Someone left you a gift here.",
  "The cracked stone falls in. Something glints inside.":
    "The cracked stone fell in. Something shiny is inside.",
  "\"He held the bridge for a night and a day. The keep still stands.\" The rest is worn away.":
    "The sign says: \"He guarded the bridge for a whole day and night.\" The rest is worn off.",
  "Three stones. A little tower. People used to do this.":
    "Three stones in a little tower. Try stacking some too.",
  "The sheep went in. It started eating. It is not leaving.":
    "The sheep went in the pen. It's eating now.",
  "A fish. It flopped. Then it was a rupee. Then it was a fish again.":
    "The fish flopped and turned into a rupee!",
  "A gold skull. Who put that in a tree.":
    "A gold skull in a tree? Weird!",
  "Something gold in the branches. A bang. Or a roll into the trunk.":
    "Something gold is up in the branches. Try a bomb, or roll into the tree.",
  "The roots kept a sling, and a key that is not a key for this room.":
    "The roots hid a sling, and a key for a different room.",
  "The roots kept twenty coins, and a key that is not a key for this room.":
    "The roots hid twenty coins, and a key for a different room.",
  "Nine coins in a knot of wood.":
    "Nine coins hidden in the wood.",
  "The tree breaks. It was a tree. One coin, out of pity.":
    "The tree broke. Just one coin inside.",
  "Most trees are just trees.":
    "This is just a normal tree.",
  "The ice gives up. Bombs, and a few coins, were frozen inside.":
    "The ice melted. Bombs and coins were frozen inside!",
  "The cold holds. You can cross.":
    "The ice is solid now. You can walk across.",
  "Mushrooms in a circle. Nothing else happens. It is still a nice circle.":
    "Mushrooms in a circle. Nothing happens. It just looks nice.",
  "The root key turns. Twenty-five coins were under the well road.":
    "The root key worked! Twenty-five coins were under the well road.",
  "I only sit here after dark. South, one trunk leans. I would not bomb it. Unless I would.":
    "I only come out at night. South of here, one tree leans over. Try a bomb on it.",
  "The grass is still warm. They only come at night.":
    "The grass is still warm. Something comes here at night.",
  "The fountain does not mind the company.":
    "A fountain. A nice spot to rest.",
  "The water hid the points.":
    "The water covered up the spikes.",
  "Water. The bottom is not kind.":
    "Deep water. Don't fall in!",
  "The floor was a hole.":
    "The floor fell away. It was a hole!",
  "A board hangs. The rope is holding it.":
    "A board hangs over the hole. A rope holds it up.",
  "Wet boots. The fire did not like that.":
    "Your boots are wet. Water puts fire out.",
  "Hot.":
    "Hot! Don't touch.",
  "A wall of fire. Water is on the left.":
    "A wall of fire. There is water on the left.",
  "The floor is ice. Slow feet hold better.":
    "The floor is icy. Walk slowly so you don't slide.",
  "A wooden box. A shelf up the wall.":
    "A wooden box. There's a shelf up on the wall.",
  "A floor plate. The bars drop when it is heavy.":
    "A floor plate. Put something heavy on it to drop the bars.",
  "A hammock. Jump to get out. Do not fall asleep.":
    "A hammock. Jump to get out.",
  "The chimes. Gran hears them from inside.":
    "Wind chimes. Gran can hear them from inside.",
  "Three fireflies. The jar is a lantern now.":
    "Three fireflies! The jar glows like a lantern now.",
  "Flag down. The mailman will skip you.":
    "Flag down. No mail today.",
  "The pad held. Do not stay. They sink if you stay.":
    "The lily pad holds you, but it sinks if you stay. Keep hopping!",
  "Lily pads. Hop.":
    "Lily pads. Hop across!",
  "The balloon took you a little. Then it popped. Sorry.":
    "The balloon lifted you a little, then popped.",
  "A balloon in the oak. Climb.":
    "A balloon in the oak tree. Climb up to get it.",
  "A blade of grass. It whistled. The birds answered.":
    "You whistled with a blade of grass. The birds whistled back.",
  "The vane spun. Wind is that way. Probably.":
    "The weather vane spun. The wind blows that way.",
  "A weather vane. A rooster that never crows.":
    "A weather vane shaped like a rooster.",
  "Under the table. Gran still sees you.":
    "You're hiding under the table. Gran can still see you!",
  "You pulled the cart. It has no horse. It has you.":
    "You pulled the cart all by yourself.",
  "A rooster. Morning already happened. He does not care.":
    "A rooster. He crows even when it isn't morning.",
  "You looked down the chimney. Pie. You cannot reach it from here.":
    "You looked down the chimney. Pie! But you can't reach it.",
  "You spun him. The crows left. Then they came back.":
    "You spun the scarecrow. The crows flew away, then came back.",
  "A scarecrow. His arm waves even when the wind does not.":
    "A scarecrow. Its arm waves, even with no wind.",
  "Three flags. The horse knew the course.":
    "Three flags! Your horse finished the course.",
  "You rode the course. The horse shook its head like a champion.":
    "You finished the course! Your horse looks proud.",
  "The wind took the leaves. And you.":
    "The wind blew the leaves up, and you too!",
  "Bram!! Behind the tree. “I was bark.”":
    "Bram!! He was hiding behind the tree. “I was being bark.”",
  "Sela. Under the long arm. “I was a quiet rock.”":
    "Sela! She was under the long branch. “I was being a quiet rock.”",
  "You found them both. They want to hide again later.":
    "You found them both! They want to play again later.",
  "Gran took the apple. She cut it in four. One for you.":
    "Gran cut the apple in four pieces. One is for you.",
  "The plane flew. It knows the wind.":
    "The plane flew far on the wind.",
  "It landed in the grass. A rupee was folded in the wing.":
    "It landed in the grass. A rupee was folded inside the wing!",
  "The hen puffed up. The chick went under her wing.":
    "The hen puffed up. The chick hid under her wing.",
  "Under the tree. Roots. Quiet. A box.":
    "Under the tree: roots, and a box.",
  "Gran’s winter jars. And a rupee in the sugar.":
    "Gran's jars of winter food. And a rupee in the sugar!",
  "The horse jumped. Flowers on the other side.":
    "Your horse jumped the fence! Flowers on the other side.",
  "A rupee in the flowers. The horse knew.":
    "A rupee in the flowers!",
  "You walked under it. The end is never where you think.":
    "You walked under it! The end keeps moving away.",
  "The rock sank. The song knew the way.":
    "The song made the rock sink!",
  "A rock with holes. A song might move it.":
    "A rock with holes. Try playing a song.",
  "Someone is home. A sleepy voice. Then a coin under the door.":
    "Someone sleepy is home. They slid a coin under the door.",
  "From up here you saw the island. And the hatch. And the rock with holes.":
    "From up here you can see the island, the hatch, and the rock with holes.",
  "You sat. They scooted over.":
    "You sat down. They moved over to make room.",
  "They took the crate. Thanks. It was heavy.":
    "They took the crate. Thanks! It was heavy.",
  "You won. They are breathing hard.":
    "You won! They're out of breath.",
  "They got there. Barely.":
    "They won, just barely.",
  "The cat knew. A rupee in the hole.":
    "The cat showed you a rupee in a hole!",
  "The dog dug. You waited. There was a rupee.":
    "You waited while the dog dug. It found a rupee!",
  "The chicken glided. Roofs are easy this way.":
    "The chicken glided down. Jumping off roofs is easy with a chicken!",
  "Cold air seeps through the crack.":
    "Cold air comes through the crack. Something is behind this wall.",
  "The whole vale. The flag is loud up here.":
    "You can see the whole vale from up here. The flag flaps loudly.",
  "Sela put it in the cup. Two flowers now. One smooshed. One from the yard.":
    "Sela put it in her cup. Now there are two flowers.",
  "For me? They put it in their pocket. It will not last. They know.":
    "They put it in their pocket. They liked it.",
  "You got them. Swim to the grass.":
    "You got them! Swim back to the grass.",
  "They coughed. Then they ran home. They did not say thank you. They will.":
    "They coughed and ran home. They'll thank you later.",
  "Someone is in the pond. They are not swimming on purpose.":
    "Someone is stuck in the pond! Swim out and help them.",
  "A little key in the sugar. She knew.":
    "A little key in the sugar jar!",
  "The little key fit. Gran’s rainy-day rupees.":
    "The little key fit. Gran's saved-up rupees!",
  "A chest. It wants a little key.":
    "A chest. You need a little key.",
  "The last one sat on a hatch.":
    "The last stone was on top of a hatch.",
  "The crate sat. A click. A door in the grass.":
    "The crate is on the stone. Click! A door opened in the grass.",
  "A kite. It still wanted the wind.":
    "A kite. It still wants to fly.",
  "A kite in the oak. Climb. Or a bang.":
    "A kite stuck in the oak. Climb up, or use a bomb.",
  "Too wide. The eye is on the other side.":
    "Too far to jump. The eye is on the other side. Use your sling.",
  "A drop. The eye watches from the far ledge.":
    "A big drop. The eye is on the far ledge. Hit it with your sling.",
  "The number stone is left.":
    "One left: the number stone.",
  "A stone wants the gold circle.":
    "Push a stone onto the gold circle.",
  "The lamp was on. They were waiting.":
    "The lamp was on. They were waiting for you.",
  "The tree looks smaller from here. Then it looks like home.":
    "The tree looks small from here. It looks like home.",
  "Eyes in the trees. They go out if you walk closer.":
    "Glowing eyes in the trees. They go away if you walk closer.",
  "You put a flower down. The names stay.":
    "You put a flower down.",
  "Oat. Reed. People who went in a box. Oakstead still says their names.":
    "A stone with names: Oat and Reed. People in Oakstead still remember them.",
  "A stone. Names. Someone left a dry flower.":
    "A stone with names on it. Someone left a dry flower.",
  "A swing. Nobody is on it. The wind is.":
    "A swing. Nobody is on it. The wind is moving it.",
  "You sat. It creaked like it missed someone smaller.":
    "You sat on the swing. It creaked.",
  "The lamp is on. Gran leaves it on so the tree is a star.":
    "The lamp is on. Gran leaves it on so you can find home.",
  "The pond is too still. Something is under it. Then it isn’t.":
    "The pond is very still. Something moved under it!",
  "A coin went in. The well kept it. Then a heart came up anyway.":
    "You dropped in a coin. A heart came up!",
  "A whisper from the well. It said a name. Then it didn’t.":
    "A whisper came from the well. It said a name, then stopped.",
  "Crows on the keep. They know who went in.":
    "Crows on the castle. They watch who goes in.",
  "The scarecrow turned. It is looking at the road home.":
    "The scarecrow turned to face the road home.",
  "A sock on a branch. Bram said he would throw it at a fang.":
    "A sock in a tree. Bram wanted to throw it at a fang.",
  "The roof ticks. Gran’s chair creaks. Someone is pretending to sleep.":
    "The roof creaks. Gran's chair creaks. Someone is pretending to sleep.",
  "A drawing on the wall. Four people. One is you. The lamp is a star.":
    "A drawing on the wall: four people. One of them is you.",
  "Bram’s bed. A stick under it. He practiced being you.":
    "Bram's bed. A stick is under it. He pretends to be you.",
  "Sela’s cup. Two flowers. One smooshed. One from the yard.":
    "Sela's cup has two flowers in it.",
  "You sat. The vale got quieter. Soup would be good.":
    "You sat down. It got quiet. Soup sounds good.",
  "Your chest is loud. Home is far.":
    "Your hearts are low. Eat something or rest.",
  "Drip. Then nothing. Then drip. Do not wait for the third.":
    "Water is dripping. Keep moving.",
  "Rain on the roof. Gran says that is the vale washing its face.":
    "Rain on the roof. Gran says the rain washes the vale.",
  "Rain. The vale looks like it is sorry.":
    "It's raining.",
  "A quiet song. Bram stopped kicking the wall. Sela’s breathing got slow.":
    "You played a quiet song. Bram and Sela fell asleep.",
  "You dreamed the king’s wings. Then the lamp. Then soup.":
    "You dreamed about the king, the lamp, and soup.",
  "You dreamed the vale was small enough to hold.":
    "You had a nice dream about the vale.",
  "The tree is a speck. The lamp is still on. You could go back.":
    "The tree is far away now. The lamp is still on. You can go back.",
  "Dusk. The road home is the color of soup.":
    "It's getting dark. Time to head home?",
  "From here the vale is dark. One light. Yours.":
    "It's dark out here. You can see one light. That's your home.",
  "Behind the water. It is quiet in here.":
    "Behind the waterfall. It's quiet in here.",
  "Someone hid this. They did not come back.":
    "Someone hid this here and never came back.",
  "The mushroom threw you. That is what they do.":
    "The mushroom bounced you up!",
  "It rolled. Something was behind it.":
    "It rolled away. Something was behind it.",
  "A rupee the rock was sitting on.":
    "A rupee was under the rock.",
  "A rock in the path. Push.":
    "A rock in the path. Push it.",
  "Bite yet? He shook his head. Then the line jumped.":
    "Any bites? He shook his head. Then his line jumped!",
  "Someone is fishing. They have been here a while.":
    "Someone is fishing. They've been here a long time.",
  "The owl waited. Then it flew toward the water.":
    "The owl waited, then flew toward the water. Follow it!",
  "They backed up. The chicken is judging them.":
    "They backed away from the chicken.",
  "Inside the mill. Grain. Dust. A ladder.":
    "Inside the mill: grain, dust and a ladder.",
  "The mill roof. Town looks small.":
    "On the mill roof. The town looks small from here.",
  "The bottom of the well. Cold. A gleam.":
    "The bottom of the well. It's cold. Something shiny is here.",
  "It is coming down.":
    "It's falling!",
  "It fell across the ditch. A bridge.":
    "The tree fell across the ditch. Now it's a bridge!",
  "A thin tree by a ditch. Chop.":
    "A thin tree by a ditch. Chop it down with your sword.",
  "Grain. And a rupee the miller lost.":
    "Grain, and a rupee the miller lost.",
  "A sack on a rope. Slash the rope.":
    "A sack hangs on a rope. Cut the rope with your sword.",
  "The attic. Gran’s winter coats. And a rupee in a pocket.":
    "The attic: Gran's winter coats, and a rupee in a pocket.",
  "Three stones. A lid opened in the grass.":
    "Three stones! A lid opened in the grass.",
  "Three flat stones. Stand on each.":
    "Three flat stones. Stand on each one.",
  "The ground gives way.":
    "The ground is falling!",
  "Your health fills.":
    "Your hearts are full.",
  "Arrows, still dry.":
    "Arrows!",
  "The quiver is full. A few coins instead.":
    "Your quiver is full, so you get coins instead.",
  "A chair, underground. Nobody is sitting in it.":
    "A chair underground. Nobody is in it.",
  "Coins. The heart was already yours.":
    "Coins. You already got the heart.",
  "Too many. The door stays shut.":
    "Too many! The door stays shut.",
  "Room 4 cracks open. Twelve coins, and the snoring stops.":
    "Room 4 opens. Twelve coins! The snoring stops.",
  "Not four. The desk skips that door. He snores the missing count.":
    "Not four. Count the snores to find the missing number.",
  "Four. The clock agrees with the door. Eight coins drop from the slot.":
    "Four! That's right. Eight coins drop out.",
  "The ice breaks. Ashdoor is open.":
    "The ice broke. Ashdoor is open!",
  "The knife hits the plate. The inner door lifts.":
    "The knife hit the plate. The inner door opens.",
  "Your health fills, and your purse can hold fifty more.":
    "Your hearts are full, and your wallet holds fifty more.",
  "In. The hoop rang.":
    "Score! The hoop rang.",
  "The prints stopped. You dug. A rupee.":
    "The footprints stopped. You dug and found a rupee!",
  "A warm egg. Someone would want this.":
    "A warm egg. Someone might want it.",
  "A nest. An egg.":
    "A nest with an egg in it.",
  "Gran wrapped it. Breakfast later.":
    "Gran wrapped it up. Breakfast for later.",
  "The painting hung crooked. Behind it, a rupee.":
    "The painting was crooked. A rupee was behind it!",
  "The log is going. Jump when you want off.":
    "The log is floating away. Jump off when you want.",
  "You stood on it. The bar swung.":
    "You stood on it. The bar swung open.",
  "It sat when you sat.":
    "It sat down when you sat down.",
  "A scarecrow. It is watching you.":
    "A scarecrow. It looks like it's watching you.",
  "The shopkeep walked by. He did not see you.":
    "The shopkeeper walked by. He didn't see you!",
  "You popped out.":
    "You hopped out.",
  "You are a barrel. F to hop out.":
    "You're hiding in a barrel! Press F to hop out.",
  "A barrel by the shop. Hide.":
    "A barrel by the shop. Hide in it.",
  "A tiny island. Nobody comes here. A chest.":
    "A tiny island with a chest. Nobody comes here.",
  "Whoever hid this swam.":
    "Someone swam here to hide this.",
  "A book was hollow. Gran knows. She smiled anyway.":
    "One book was hollow inside. Gran smiled. She knew.",
  "Your shadow hit the mark. The stone clicked.":
    "Your shadow touched the mark. The stone clicked!",
  "A stone with a mark. Wait for a long shadow.":
    "A stone with a mark. Come back when shadows are long.",
  "You slept. The vale is a different color now.":
    "You slept. Now it's a different time of day.",
  "The floor dropped. A hole. Something gleamed.":
    "The floor dropped into a hole. Something shiny is down there.",
  "The boards are split. Something hollow rings below.":
    "The boards are cracked. It sounds hollow underneath.",
  "The dog ran. Catch it at the fence.":
    "The dog ran! Beat it to the fence.",
  "You beat the dog. It licked your hand.":
    "You beat the dog! It licked your hand.",
  "The dog won. It is waiting to try again.":
    "The dog won. It wants to race again.",
  "A night cart. He only comes when the bell-town is asleep.":
    "A cart that only comes at night.",
  "A cart that was not here by day.":
    "A cart that wasn't here in the daytime.",
  "A small chest. It needs a key. The well is deep.":
    "A small chest. It needs a key. Look in the deep well.",
  "The well key fit. Whoever hid this used both places.":
    "The key from the well fit!",
  "The chest. You have a key.":
    "A chest. You have a key for it.",
  "The target rang. A plank fell.":
    "The target rang. A plank fell down.",
  "A target. A hanging plank. Hit the target.":
    "A target and a hanging plank. Hit the target.",
  "Under the pond. A chest in the weeds. Your lungs said hurry.":
    "A chest in the weeds under the pond. Hurry before you run out of air!",
  "The middle is deep. Something sits on the bottom.":
    "The middle is deep. Something is on the bottom.",
  "You watered it. It climbed. You can too.":
    "You watered it. It grew into a vine. You can climb it!",
  "A dry bean. It wants water.":
    "A dry bean. It needs water.",
  "A dry bean. Water would wake it.":
    "A dry bean. Water would make it grow.",
  "The goat ate it. It did not say thank you. Goats don’t.":
    "The goat ate it. Goats never say thank you.",
  "A goat. It is looking at what you are holding.":
    "A goat. It wants what you're holding.",
  "The bell rang. A latch clicked, far off.":
    "The bell rang. A latch clicked somewhere far away.",
  "A latch. The bell in town might reach it.":
    "A latch. Maybe ringing the town bell opens it.",
  "You stacked them. Now you can climb.":
    "You stacked them. Now you can climb up.",
  "Two crates. Stack them. Climb.":
    "Two crates. Stack them, then climb.",
  "Finn's tally board. The marks are in threes.":
    "Finn's tally board. The marks are in groups of three.",
  "A bread basket. Nora’s. Still warm in the middle.":
    "Nora's bread basket. Still warm.",
  "Four. The row is even. Cobb can stop calling the gap a fifth.":
    "Four! The row is even now.",
  "The last board. A purse was under it. Fifteen coins. The name is worn off.":
    "A purse under the last board! Fifteen coins.",
  "Not the last. The row keeps going.":
    "Not the last one. The row keeps going.",
  "The crows scatter. Bramble will want to hear that.":
    "The crows flew away. Tell Bramble!",
  "The hens have opinions.":
    "The hens are clucking at you.",
  "The pig. Jump on, or talk.":
    "A pig. Jump on it, or talk to it.",
  "You're on a pig. Jump to hop off.":
    "You're riding a pig! Jump to hop off.",
  "A purse in the weeds behind the boarded house.":
    "A purse in the weeds behind the boarded-up house.",
  "Too many. She stopped counting.":
    "Too many knocks. She lost count.",
  "The shutter slides. She only answers even knocks.":
    "The window slides open. She only answers an even number of knocks.",
  "Odd. The lamp goes dim. She does not answer an odd knock.":
    "That's odd. The lamp went dim. Try an even number of knocks.",
  "The tan cat winds around your feet. A rupee in the fur.":
    "The tan cat rubs your feet. It had a rupee in its fur!",
  "A tan cat. It likes still feet.":
    "A tan cat. It likes it when you stand still.",
  "The plant drank.":
    "The plant drank the water.",
  "A thirsty plant. The creek is close.":
    "A thirsty plant. The creek is close by.",
  "The door was stuck. Your shoulder was not.":
    "The door was stuck, but you pushed it open.",
  "A shed. The door does not want to move.":
    "A shed. The door is stuck. Push hard.",
  "The dock leans. Something heavy on the land side would help.":
    "The dock tips. Put something heavy on the land end.",
  "A barrel. It rolls if you bump it. You can also get in.":
    "A barrel. Bump it to roll it, or climb in.",
  "You fit. Barely.":
    "You fit, just barely.",
  "The mat is flipped.":
    "You flipped the mat.",
  "Leaves. And something that was not a leaf.":
    "Leaves, and something that isn't a leaf.",
  "The bucket brought something up.":
    "The bucket brought something up!",
  "A bucket on a rope. You can lower it.":
    "A bucket on a rope. You can lower it down.",
  "A latch. Push, or lift it.":
    "A latch. Push it, or lift it.",
  "The latch is on top. A sword does not lift a latch.":
    "The latch is on top. Your sword can't lift it.",
  "You stood on the cart. The bag was not high anymore.":
    "You stood on the cart. Now you can reach the bag.",
  "A cart. A bag hangs over there.":
    "A cart. A bag hangs up high over there.",
  "The stone was loose. Something was under it.":
    "The stone was loose. Something was under it!",
  "This stone sits different from the others.":
    "This stone looks different from the others.",
  "The nest was only sitting there.":
    "The nest was just sitting there.",
  "A nest. Too high for hands. Not for a stick.":
    "A nest. Too high to reach. Try a stick.",
  "The bed bounced.":
    "You bounced on the bed.",
  "Gran keeps coins under the bed. She said not to look.":
    "Gran keeps coins under the bed. She said not to look!",
  "The rug hid a coin. Rugs do that.":
    "A coin was under the rug.",
  "The cup rolled. Gran is going to know.":
    "The cup rolled away. Gran will notice!",
  "The pot went off the deck. Dirt. And a rupee.":
    "The pot fell off the deck. Dirt, and a rupee!",
  "The vale is huge from here.":
    "You can see the whole vale from here.",
  "The chime rang. Birds left the oak.":
    "The chime rang. Birds flew out of the oak.",
  "They got splashed. They did not think it was funny.":
    "You splashed them. They didn't think it was funny.",
  "A letter for Gran. You put it back. Mostly.":
    "A letter for Gran. You put it back.",
  "The mailbox. It is not locked.":
    "The mailbox isn't locked.",
  "You stood in the laundry. From far away you were a shirt.":
    "You stood in the laundry. From far away you look like a shirt!",
  "A wish needs a coin.":
    "You need a coin to make a wish.",
  "You wished. The water does not talk back. Not out loud.":
    "You made a wish.",
  "You already wished today.":
    "You already made a wish today.",
  "Hay is soft. Something hard was in it anyway.":
    "Hay is soft, but something hard was inside.",
  "The pie was cooling. It is yours now. They will notice.":
    "You took the pie. They will notice!",
  "A pie on the sill. Still warm.":
    "A pie cooling on the window. Still warm.",
  "A kid’s ball. They left it up there.":
    "A kid's ball got stuck up there.",
  "You swept. A rupee was in the dirt.":
    "You swept and found a rupee in the dirt.",
  "A voice from inside: We’re eating!":
    "A voice from inside: \"We're eating!\"",
  "The bell rang. They came out wiping their hands.":
    "The bell rang. They came out to eat.",
  "The board dumped you. Something heavy on the other end would hold it.":
    "The board tipped you off. Put something heavy on the other end.",
  "The crate held the other end. You went up.":
    "The crate held down the other end. Up you go!",
  "You skipped it.":
    "It skipped across the water!",
  "Flat stones. The pond is right there.":
    "Flat stones by the pond. Try skipping one.",
  "The wheel took you. Jump when you want off.":
    "The wheel is carrying you. Jump off when you want.",
  "The mill wheel. A blade is low.":
    "The mill wheel. One paddle is low enough to jump on.",
  "You walked the fence. The sheep watched.":
    "You walked along the fence. The sheep watched.",
  "The horse ate it. Now it will come when you call.":
    "The horse ate it. Now she'll come when you call.",
  "The stick caught. It is a torch now.":
    "The stick caught fire. It's a torch now!",
  "A dark lantern. Fire would help.":
    "A dark lantern. Light it with fire.",
  "The oak has a swing.":
    "The oak tree has a swing.",
  "A hole in the oak. Something shines.":
    "A hole in the oak. Something is shining in there.",
  "A rupee in the tree. Birds were saving it.":
    "A rupee in the tree. Birds were keeping it.",
  "You caught it with your hands. It is wet. You are wet.":
    "You caught it with your hands! Now you're wet.",
  "Fish in the shallows. Stay still.":
    "Fish in the shallow water. Stand still.",
  "Gran: Supper is not ready! And get down from there!":
    "Gran: \"Supper isn't ready! And get down from there!\"",
  "You hid in the wagon. From the road you were a sack.":
    "You hid in the wagon. From the road you look like a sack!",
  "Cold pie. Someone packed it and did not come back. Still good.":
    "Cold pie. Someone left it here. Still good!",
  "Someone left pie. Sit.":
    "Someone left a pie. Sit down and eat.",
  "Pinned to the tent: \"Gone to follow the rabbit. Stand still and it sniffs you. Coins in the pot for whoever keeps the fire.\"":
    "A note on the tent: \"Went to follow the rabbit. Stand still and it will sniff you. Keep the fire going and take the coins in the pot.\"",
  "The owl dropped a rupee. Then it looked at the keep. Then at the tree roots.":
    "The owl dropped a rupee. Then it looked at the castle, then at the tree roots.",
  "Hoo. The tree has a mouth in the roots. The keep has a crack. The pond has a person.":
    "Hoo! There's a hole in the tree roots. The castle wall has a crack. Someone is in the pond.",
  "A sleeping owl. Come back when it is dark.":
    "A sleeping owl. Come back when it's dark.",
  "The bell. Home might hear it.":
    "A bell. Maybe they can hear it at home.",
  "Three rings. The lamp at the tree got brighter. They heard you.":
    "Three rings! The lamp at home got brighter. They heard you.",
  "Three rings. Something fell out.":
    "Three rings! Something fell out.",
  "A bell. Hit it. At night, three times.":
    "A bell. Hit it. At night, hit it three times.",
  "A rock that talks back. Say something. Or play.":
    "A rock that talks back. Say something, or play a song.",
  "It said the keep has a crack. Then it got shy.":
    "It said the castle wall has a crack. Then it got shy.",
  "The fox sat. Then it walked. Follow. Quietly.":
    "The fox sat, then walked away. Follow it quietly.",
  "The den. A rupee. And a sock.":
    "The fox's den. A rupee, and a sock.",
  "A fox. Chase it, or sit still.":
    "A fox. Chase it, or sit still and wait.",
  "A ghost sat down. Then it stood. Follow it.":
    "A ghost sat down, then stood up. Follow it.",
  "A bench. Sit still.":
    "A bench. Sit still for a bit.",
  "It pointed at the grass. A rupee that is cold.":
    "It pointed at the grass. There's a cold rupee there.",
  "The paint became a door. For a second. A ledge.":
    "The painted door opened for a second. There's a ledge!",
  "Knock. Nobody.":
    "You knocked. Nobody answered.",
  "A song might know this door.":
    "Try playing a song at this door.",
  "A door painted on a cliff. Knock. Or play.":
    "A door painted on a cliff. Knock, or play a song.",
  "A conch. Blow it.":
    "A big seashell. Blow into it.",
  "A hill that's snoring. The ear looks like a cave.":
    "A hill that's snoring! Its ear looks like a cave.",
  "You walked into an ear. It is warm. A rupee was wax.":
    "You walked into the hill's ear. It's warm. A rupee was inside.",
  "Your reflection waved first.":
    "Your reflection waved at you first!",
  "A skip. The rings went out and came back.":
    "It skipped! Rings spread out on the water.",
  "A bone. Someone stomped it up.":
    "A bone came up when you stomped.",
  "The ground looks bony. Stomp.":
    "The ground looks bony. Stomp on it.",
  "Now pull.":
    "Now pull it out.",
  "It came free. Wood. Still sharp enough.":
    "It came out! A wooden sword. Still sharp.",
  "Best nap. Hearts came back. A rupee in the pocket.":
    "Great nap! Your hearts came back. A rupee was in your pocket.",
  "A hammock. Lie still.":
    "A hammock. Lie down and stay still.",
  "Wet paint. Your feet are blue. Walk. The prints go somewhere.":
    "Wet paint! Your feet are blue. Walk and follow your blue footprints.",
  "The last print. A rupee stuck in the grass.":
    "The last footprint. A rupee was stuck in the grass.",
  "The crab took a crumb. It left a rupee. Even trade.":
    "The crab took a crumb and left a rupee.",
  "A crab. If you chase it, it runs. If you wait, it comes.":
    "A crab. If you chase it, it runs away. If you wait, it comes to you.",
  "The cloud caught you.":
    "The cloud caught you!",
  "The sand-ship slid. Stop running to hop off.":
    "The sand ship is sliding. Stop running to hop off.",
  "A ship with no water. Climb on. Run to sail.":
    "A ship on land. Climb on, then run to sail.",
  "The knight moved like a knight. Check.":
    "The knight moved in an L, like in chess!",
  "A knight. Push it. Knights move in an L.":
    "A knight. Push it. Knights move in an L shape.",
  "You bounced on the beak. Squeak.":
    "You bounced on the beak. Squeak!",
  "A duck the size of a lake. Climb it. Bounce.":
    "A duck as big as a lake. Climb it and bounce.",
  "You walked through. A garden nobody planted.":
    "You walked through the door into a secret garden.",
  "A door. No house. Walk through.":
    "A door with no house. Walk through it.",
  "You walked around it. Now it points north. For real.":
    "You walked around it. Now it points north.",
  "Left, middle, right. The funny key was the last one.":
    "Left, middle, right. You played the tune!",
  "A note. Keep walking the keys.":
    "A note! Keep walking on the keys.",
  "A piano. Walk the keys. Left to right.":
    "A piano. Walk on the keys from left to right.",
  "You filled the spoon. A giant might come. Might.":
    "You filled the spoon. Maybe a giant will come.",
  "A giant spoon. It is dry. Water would fill it.":
    "A giant spoon. It's dry. Fill it with water.",
  "The paper boat went. Jump off when you want.":
    "The paper boat is moving. Jump off when you want.",
  "A paper boat. Stand on it. Walk.":
    "A paper boat. Stand on it and walk.",
  "You sat. It purred. The whole hill purred.":
    "You sat. The whole hill purred like a cat.",
  "The hill bounced you.":
    "The hill bounced you!",
  "This hill is breathing. Sit, or jump.":
    "This hill is breathing. Sit on it, or jump.",
  "It snapped. You got the bigger half. That is the rule.":
    "It snapped! You got the bigger half.",
  "A wishbone. Two people pull. Or a sword.":
    "A wishbone. Pull it with a friend, or with your sword.",
  "The cart rolled. Stop running to hop off.":
    "The cart is rolling. Stop running to hop off.",
  "A cart. Climb in. Run.":
    "A cart. Climb in and run.",
  "Your shadow got long. It pointed at the tree. Then at the keep.":
    "Your shadow got long. It pointed at the tree, then at the castle.",
  "You sat in a giant cup of cold tea. A rupee sank past your knee.":
    "You sat in a giant cup of cold tea. A rupee sank past your knee!",
  "You poured. Now it is tea. Sort of.":
    "You poured water in. Now it's kind of tea.",
  "A teacup for a giant. Climb in. Or fill it.":
    "A giant's teacup. Climb in, or fill it.",
  "Weeeee.":
    "Wheee!",
  "This hill is suspiciously smooth. Climb up. Slide.":
    "This hill is very smooth. Climb up and slide down.",
  "You put it on. The world got smaller.":
    "You put it on. Everything looks bigger now!",
  "Someone wrote on the back. The front only points.":
    "Someone wrote on the back of the sign.",
  "The oak did not talk. It creaked, which is almost talking.":
    "The oak didn't talk. It just creaked.",
  "Rupees, and a sling-shaped hollow in the dust. Whoever had it went to Sun Hollow.":
    "Rupees, and a sling-shaped mark in the dust. Someone took the sling to Sun Hollow.",
  "Rupees. You already carry a sling.":
    "Rupees. You already have a sling.",
  "You bombed a pot. It had coins. That feels excessive.":
    "You bombed a pot. It had coins inside!",
  "The pot was empty. It seems personal.":
    "The pot was empty.",
  "It now says: I warned you.":
    "Now it says: I warned you.",
  "A fish is offended. It throws three coins back.":
    "The fish threw three coins back at you!",
  "Your sword is on fire. Wren would like you to take it outside.":
    "Your sword is on fire! Wren wants you to take it outside.",
  "The ice went. Water under it. A rupee that was stuck.":
    "The ice melted. A rupee was stuck under it.",
  "The ice sat on the plate. Something clicked under the pond.":
    "The ice block is on the plate. Something clicked under the pond.",
  "A block of ice. Push it onto the stone. Or a bang. Or a fire.":
    "A block of ice. Push it onto the stone. Or melt it with fire or a bomb.",
  "A stone in the ice. It wants weight.":
    "A stone plate in the ice. Put something heavy on it.",
  "The rock rolled. A hole. Dark.":
    "The rock rolled away. There's a dark hole.",
  "A rock leans on the hill. Wind hums behind it.":
    "A rock leans on the hill. Wind blows behind it. Something is back there.",
  "You beat Bram. He is on the ground laughing.":
    "You beat Bram! He's laughing on the ground.",
  "Bram is bouncing. Run and he will race you.":
    "Bram is bouncing. Run and he'll race you.",
  "Sela put it in a cup. “Now I have two. One smooshed. One from you.”":
    "Sela put it in a cup. “Now I have two. One squished, and one from you.”",
  "The wall fell in. A hole. The keep did not like that.":
    "The wall broke open. There's a hole!",
  "Cold air seeps through the cracked keep wall.":
    "Cold air comes through the cracked castle wall. Something is behind it.",
  "A whole heart. The ache is gone.":
    "A whole heart! You feel all better.",
  "The sack fills your purse.":
    "The sack's coins went in your wallet.",
  "The sack is empty. Your purse was already full.":
    "The sack is empty. Your wallet was already full.",
  "These boards are split worse than the rest.":
    "These boards are more cracked than the others.",
  "It dents. It does not move.":
    "It dented, but it didn't move.",
  "The stone settles. Coins were under it.":
    "The stone settled. Coins were under it!",
  "The log sits across. Two banks. One stick. Reed can use this bank again.":
    "The log makes a bridge across the creek. Reed can cross here again.",
  "You held on the whole way.":
    "You held on the whole way!",
  "Stones in the creek. Keep your feet dry.":
    "Stones in the creek. Hop across and keep your feet dry.",
  "The pinwheel went crazy.":
    "The pinwheel spun really fast!",
  "Rain water. Cold. The dry vine would like this.":
    "Cold rain water. The dry vine needs this.",
  "It landed on you. Then it left. That still counts.":
    "It landed on you, then flew away.",
  "A spinning seed. It helicoptered.":
    "A spinning seed. It flew like a helicopter!",
  "Seeds in the oak. Shake it.":
    "Seeds in the oak. Shake the tree.",
  "That board always creaks. Gran knows when you sneak.":
    "That board always creaks. Gran hears you sneaking.",
  "The oak is hollow on this side. Something knocked back.":
    "The oak is hollow on this side. Something knocked back!",
  "They ate the flower. They wanted bread. They did not say no.":
    "They ate the flower, even though they wanted bread.",
  "Ducks. They will follow food.":
    "Ducks. They follow you if you have food.",
  "Ringer. Or close. Gran used to win this.":
    "So close! Gran used to win this game.",
  "Horseshoes. Throw at the stake.":
    "Horseshoes. Throw one at the stake.",
  "The shadow says it is later than you think.":
    "The shadow shows it's later than you think.",
  "A sundial. No gears. Just the sun.":
    "A sundial. It tells time with the sun.",
  "A picnic with no food. Still a picnic.":
    "A picnic blanket with no food.",
  "A blanket. You can sit.":
    "A blanket. You can sit on it.",
  "The ball bounced. Then it bounced again.":
    "The ball bounced, and bounced again.",
  "The cows did not come. They are not cows. They are sheep.":
    "You rang the bell, but these aren't cows. They're sheep!",
  "Fang's ears went up.":
    "Fang's ears went up!",
  "A stick. Fang is watching it.":
    "A stick. Fang is watching it. Throw it!",
  "Fang has it.":
    "Fang got it!",
  "He brought it back. He looks very pleased with himself.":
    "He brought it back. He looks very proud.",
  "You counted. You lost count. That is how stars work.":
    "You tried to count the stars, but there are too many!",
  "You hopped when it hopped.":
    "You hopped when it hopped!",
  "Footprints. They stop where nobody usually stands.":
    "Footprints that stop in a strange spot.",
  "A rope glove. The fingers are still a little warm.":
    "A rope glove. It's still a little warm.",
  "A scrap in the cuff. I rang it. Don't make a fuss.":
    "A note in the cuff: \"I rang it. Don't make a fuss.\"",
  "Under that: the horse fence, west side. The loop is off. The glove stays. He means to come back.":
    "More of the note: \"Horse fence, west side. The loop is off.\" He plans to come back.",
  "Fishing log: \"Biggest fish: three hands. Biggest lie: five hands. Lizards on the hill by the old watchtower again; fished elsewhere.\"":
    "Fishing log: \"Biggest fish: three hands long. Lizards are on the hill by the old watchtower again, so I fished somewhere else.\"",
  "Oat's tally board: a mark for every sack milled. Rows and rows. At the bottom: \"The mill doesn't stop. Neither do I.\"":
    "Oat's tally board: a mark for every sack of grain milled. At the bottom: \"The mill never stops. Neither do I.\"",
  "Pressed flowers, each labelled. The last one: \"From the fairy ring past the knight. Don't step in without a song.\"":
    "Pressed flowers, each with a label. The last one: \"From the fairy ring past the knight. Don't step in without a song.\"",
  "Reed's note: \"The big oak west of town has roots like a hand. Something blue sits between the fingers. Not my axe's business.\"":
    "Reed's note: \"The big oak west of town has roots like a hand. Something blue is between the fingers.\"",
  "A crate packed for the far towns and never sent. A purse slipped down the side: four coins.":
    "A crate that was never sent. A purse slid down the side: four coins.",
  "Old guard's journal: \"The knight on the castle road faces the keep. Look behind him, not at him.\"":
    "Old guard's journal: \"The knight on the castle road faces the castle. Look behind him.\"",
  "A sketch of the stone bridge over the east stream. A tiny gem is drawn right on the top of the arch.":
    "A drawing of the stone bridge over the east stream. A tiny gem is drawn on the top of the arch.",
  "Flint's ledger: \"Horseshoes for the carrot horse. Paid in carrots. Again.\"":
    "Flint's notes: \"Horseshoes for the carrot horse. Paid in carrots. Again.\"",
  "The egg basket. Under the straw, two coins and a feather. The hens are better savers than Bramble.":
    "The egg basket. Two coins and a feather under the straw.",
  "It rolled.":
    "It rolled away.",
  "The can rang.":
    "You kicked the can. Clang!",
  "A stump. You can count the rings.":
    "A tree stump. You can count its rings.",
  "Forty rings. The oak is old.":
    "Forty rings. This tree was old!",
  "The seeds went. Make a wish.":
    "The seeds blew away. Make a wish!",
  "A bug ran. And a rupee.":
    "A bug ran out. And a rupee!",
  "Ants in a line. They are busy.":
    "Ants marching in a line.",
  "You followed. They had a crumb of gold.":
    "You followed the ants. They found a crumb of gold!",
  "A feather. They did not mind.":
    "A feather.",
  "It spun. Then it fell.":
    "It spun, then fell over.",
  "It floated. Then it sank. That is what they do.":
    "It floated, then sank.",
  "Sour. You ate one anyway.":
    "Sour! You ate one anyway.",
  "You climbed it. Gran stacks these.":
    "You climbed the woodpile.",
  "Gran says it keeps luck in.":
    "Gran says it brings good luck.",
  "A blanket tent.":
    "A blanket fort.",
  "You hid. The vale got quiet.":
    "You hid in the fort. It's quiet in here.",
  "You got it down. The tail was stuck.":
    "You got the kite down. The tail was stuck.",
  "Soft dirt. A stick would dig.":
    "Soft dirt. You could dig here.",
  "A worm. Fish like those.":
    "A worm. Fish like worms.",
  "Hopscotch. You did all the squares.":
    "Hopscotch! You hopped all the squares.",
  "You caught a drop. It was cold.":
    "You caught a cold drop of dew.",
  "A chain. It does not last. That is fine.":
    "A daisy chain. It won't last long.",
  "A mud pie. Gran will not want this one.":
    "A mud pie. Gran won't want to eat this one.",
  "You rode it. It has one wheel. It showed.":
    "You rode the wheelbarrow. Wobbly!",
  "You put it back. The crows noticed.":
    "You put the hat back. The crows saw.",
  "One log. Two. Gran can stack them.":
    "You split the logs. Gran can stack them.",
  "A hollow in the hill.":
    "A hole in the hill.",
  "You yelled. It yelled back. Same words.":
    "You yelled. It echoed back the same words.",
  "You walked it. Did not fall. Almost.":
    "You walked across the log without falling. Almost!",
  "The pale tree falls in. A hole is under it.":
    "The pale tree fell in. There's a hole under it.",
  "A sling. It was waiting down here.":
    "A sling was hidden down here!",
  "The rusty key fits. A new heart.":
    "The rusty key fits. A new heart!",
  "The note says: south of town, the pale tree is not quite a tree.":
    "The note says: south of town, the pale tree is not really a tree.",
  "Empty. Someone already ate.":
    "Empty. Someone already ate it.",
  "The crack was a door. Coins in the dust.":
    "The crack was a secret door. Coins in the dust!",
  "You are early for lunch.":
    "It's not lunchtime yet.",
  "You can read it now. Your health fills.":
    "You can read it now. Your hearts fill up.",
  "The word is: later.":
    "It says: later.",
  "The latch lets go. Ten coins.":
    "The latch opened. Ten coins!",
  "The cold holds. Coins under the ice.":
    "The ice is solid. Coins are frozen under it.",
  "The bottle breaks. One coin, and a wet boot.":
    "The bottle broke. One coin, and a wet boot.",
  "You kick them. Three coins and a button that does nothing.":
    "You kicked them. Three coins and a button.",
  "You reach in. Your health fills.":
    "You reached in. Your hearts fill up.",
  "A rusty spoon. And two coins.":
    "A rusty spoon, and two coins.",
  "A chicken. It stares. You leave it.":
    "A chicken. It's staring at you.",
  "Further west, a cracked rock likes a loud answer.":
    "Further west there's a cracked rock. Try a bomb on it.",
  "One coin. The chest looks embarrassed.":
    "Just one coin.",
  "It clicks. Seven coins underneath.":
    "Click! Seven coins underneath.",
  "The seam was the whole trick.":
    "The crack in the wall was the trick!",
  "The vines go up. A purse was tied in them.":
    "The vines grew up. A purse was tied in them.",
  "You crack a window in the ice. Coins.":
    "You broke a hole in the ice. Coins!",
  "You do not take it.":
    "You leave it.",
  "They whisper: the pale one, south. Bring something that breaks. Then they are gone.":
    "They whisper: \"The pale tree, south. Bring a bomb.\" Then they're gone.",
  "The middle one is soft. It is not a door. It is just soft.":
    "The middle one is soft. It's not a door.",
  "Your hand fits. Four coins.":
    "Your hand fits. Four coins!",
  "A button. It pays you nine coins and then sticks.":
    "A button. It gave you nine coins, then got stuck.",
  "Two coins and a spoon that is not yours.":
    "Two coins, and someone else's spoon.",
  "Throwing knives. Equip them, then swing.":
    "Throwing knives! Pick them in the Backpack, then swing to throw.",
  "An ice sword. Frost grew around the steel. Grove lizards will hate this.":
    "An ice sword! It hurts Grove Lizards and Ash Lizards more.",
  "A fire sword. The gray fangs of this snow will hate it.":
    "A fire sword! It hurts Gray Fangs more.",
};

/** Lines built at run time. */
export const LISTEN_PLAIN_RX: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Day (\d+)\. The vale kept a seat for you\.$/, (m) => `Day ${m[1]}. Welcome back!`],
];
