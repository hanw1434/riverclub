// Double Take. A single round offers two competing prompts.
const prompts=`My landlord just announced a $90 monthly fee for ___.
What did they dredge out of West Lake this morning?
The entire wedding was going fine until the best man unveiled ___.
In hindsight, I should have left ___ out of my college essay.
The new mayor won by promising every household ___.
What's quietly holding this friend group together?
We spent the whole group project budget on ___.
The emergency slide is for ___ only.
I've been banned from the aquarium for bringing in ___.
Our pilot just asked if anyone on board has experience with ___.
I lost the deposit. Apparently the lease specifically mentions ___.
What did my dog trade me for at the farmers market?
My therapist keeps circling back to ___.
The chef's tasting menu ends with a single spoonful of ___.
The group chat went silent when I sent a photo of ___.
In this house, we settle disputes with ___.
The magician asked for a volunteer and got ___ instead.
What made the wedding photographer delete the entire album?
The new school mascot is ___ in a little hat.
My smart fridge won't open until I apologize for ___.
The CEO took a 98% pay cut and now gets paid entirely in ___.
A mysterious donor has endowed a university chair in ___.
What do you get for finishing fourth at the Olympics?
The museum asked us to stop touching ___.
I'm giving up dating apps and putting my faith in ___.
I have exactly one red flag. It's ___.
Every night at 2 a.m., my upstairs neighbor practices ___.
Our boat tour was cut short by ___.
What got the family reunion moved to international waters?
The jury would like to see ___ one more time.
Nobody told me the hike involved ___.
My résumé has a six-month gap devoted to ___.
What does the moon look like through a really good telescope?
The secret ingredient in Grandma's soup is legally classified as ___.
The new gym has a whole floor dedicated to ___.
Why are there 46 missed calls from the babysitter?
The last thing I saw before the lights went out was ___.
Our entire defense rests on ___.
The school talent show now has a rule specifically against ___.
What's actually inside that tiny pocket on a pair of jeans?
The director's cut adds 47 uninterrupted minutes of ___.
My retirement plan depends on the resale value of ___.
This week's team-building exercise ended in ___.
The hotel website described ___ as a complimentary amenity.
My luggage never arrived. The airline gave me ___ instead.
What would make a terrible first tattoo but a great band name?
The last surviving photo of our civilization shows ___.
Our new national anthem is just the sound of ___.
I accidentally screen-shared ___ during my job interview.
What did the lake spirit demand in exchange for my phone?
The most controversial float in the parade featured ___.
My personal trainer says it's too early to reintroduce ___.
This year's hottest Halloween costume is ___.
What convinced the aliens to lock their doors?
Our new intern automated ___ and now nobody can go home.
The invitation said black tie optional, ___ mandatory.
My parents only use the internet for ___.
The village hasn't been the same since the arrival of ___.
What convinced the referee to retire at halftime?
My greatest contribution to science remains ___.`.split('\n')
const answers=`a goose with diplomatic immunity
an apology written entirely in Excel
the emotional support air fryer
a suspiciously warm envelope of cash
the entire cast of the school play, still in costume
a seven-minute voice note that starts with a sigh
a haunted rice cooker
a man who claps when the elevator lands
a reverse mermaid
the last dumpling and the politics surrounding it
a loyalty card for the emergency room
a waterproof saxophone
the secret second wedding
a slightly damp billionaire
the world's smallest restraining order
a teenage magician going through a divorce
three toddlers in a very expensive coat
a raccoon wearing my retainer
a working replica of Dad's bald spot
a bouquet of charging cables
the one remaining honest pigeon
a handwritten invoice for emotional labor
a lifeguard who can only swim on Tuesdays
a forklift full of loose shrimp
a breakup sponsored by a mattress company
an unlicensed hot dog therapist
an impressive collection of hotel doorknobs
a judge in light-up sneakers
a tax-deductible affair
a chandelier made of baby teeth
the raw charisma of a rotisserie chicken
one enormous contact lens
the bride's burner phone
a private island that disappears at high tide
an aggressive round of silent applause
a family-size tub of eye contact
a legally binding pinky promise
a group of dads comparing parking spots
the mayor's secret third eyebrow
a fortune cookie with my home address inside
a pair of noise-canceling pants
a motivational speech from a parking meter
a prenup signed in glitter gel pen
a single ravioli the size of a mattress
an immaculate fake accent
the phrase “per my last email” carved in stone
a ceremonial dunk in the hot pot
a championship belt for parallel parking
a regrettable amount of garlic butter
the last person still using a fax machine
a twelve-person tandem bicycle
an alpaca with a law degree
the neighborhood watch's anonymous gossip account
a bag of soup with no exit strategy
an open bar at a parent-teacher conference
a suspiciously articulate baby
a wedding ring with a price tag attached
a helicopter full of unpaid interns
the world's loudest indoor voice
a trampoline at the edge of a cliff
a fistful of expired coupons
an extremely local celebrity
the slow collapse of a folding chair
a life-size butter sculpture of my ex
a last-minute substitution by the choir director
the smell of a wet tennis ball
a courtroom sketch of my search history
a suitcase full of identical tiny suitcases
an unsolicited foot massage from a Roomba
a crisp high five from a stranger
the spiritual weight of 900 unread emails
a freezer full of wedding cake samples
an heirloom back scratcher
an escape room with no staff
a spectacularly ill-timed gender reveal
an influencer reviewing tap water
a kayak in the revolving door
an unblinking portrait of the dentist
a sports commentator narrating my first kiss
two strangers splitting a single noodle
the last five seconds of a very long hug
a six-foot stack of divorce paperwork
a long weekend in the lost and found
a student discount on a yacht
a funeral procession for a houseplant
a half-finished tattoo of a QR code
a marching band in the next bathroom stall
an unauthorized sequel to my birth
the quiet confidence of a man who owns a ladder
a retired police horse with a podcast
a miniature traffic jam inside a snow globe
a washing machine full of poker chips
a painfully slow wink
a passive-aggressive ice sculpture
a fish on a leash
a wedding cake with a load-bearing toothpick
yesterday's winning lottery numbers
a barbershop quartet with personal beef
a van that says “Definitely Flowers”
a handwritten parking ticket from a child
a single wet sock in a velvet box
a subpoena delivered by a singing telegram
a two-hour standing ovation for the wrong person
the family password spreadsheet
a small but vocal group of uncles
a fully furnished panic room for a hamster
a fake mustache made of real chest hair
a haunted self-checkout machine
a priest who moonlights as a nightclub DJ
a complimentary bucket of regrets
an entire orchestra tuning up in the basement
a middle seat between two rival mascots
a very public attempt at the splits
a slow-motion replay of my worst decision
a pyramid scheme for introverts
a completely avoidable sword fight
a strongly worded letter to the tide
a very expensive jar of lake water
an impromptu audit of the tooth fairy
a tuba solo nobody could stop`.split('\n')

const random=n=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*n)
function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=random(i+1)
  ;[items[i],items[j]]=[items[j],items[i]]
 }
 return items
}
export function customPack(input){
 if(input==null)return null
 function clean(key,min,max){
  const list=input[key]
  if(!Array.isArray(list)||list.length>max||list.some(s=>typeof s!=='string'||!s.trim()||s.length>240))
   throw Error('Use up to '+max+' '+key+' of 1–240 characters each')
  const rows=[...new Set(list.map(s=>s.trim()))]
  if(rows.length<min)throw Error('Include at least '+min+' different '+key)
  return rows
 }
 return {prompts:clean('prompts',2,500),answers:clean('answers',14,1200)}
}
export function startParty(r){
 const active=r.players.filter(p=>!p.away).sort((a,b)=>a.seat-b.seat)
 if(active.length<3)throw Error('Double Take needs at least 3 players')
 const scores=[...r.players,...Object.values(r.balances??{})]
 if(scores.some(p=>p.stack>=5))for(const p of scores)p.stack=0
 const judge=r.button=(active.find(p=>p.seat>(r.button??-1))||active[0]).seat
 const deck=r.pack||{prompts,answers}
 if(!r.bag||r.bag.length<2)r.bag=shuffle(deck.prompts.map((_,i)=>i))
 const pair=r.bag.splice(-2).map(i=>deck.prompts[i])
 const pile=shuffle(deck.answers.slice()),size=Math.min(7,Math.floor(pile.length/(active.length-1)))
 const h=r.hand={phase:'pick',actor:judge,pair,seats:{},entries:[],log:[active.find(p=>p.seat===judge).name+' judges this round',...pair]}
 r.number++
 for(const p of active)if(p.seat!==judge)h.seats[p.seat]=pile.splice(-size)
 for(const p of active)if(p.bot&&p.seat!==judge)autoPick(r,p.seat)
}
function autoPick(r,seat){
 actParty(r,seat,'submit',[random(2),random(r.hand.seats[seat].length)])
}
export function autoParty(r){
 const h=r.hand
 if(h.phase==='judge')actParty(r,h.actor,'award',random(h.entries.length))
 else for(const s of Object.keys(h.seats))if(!h.entries.some(e=>e.seat===+s))autoPick(r,+s)
}
export function legalParty(r,s){
 const h=r.hand
 if(h?.phase==='pick'&&h.seats[s]&&!h.entries.some(e=>e.seat===s))return {pick:true}
 if(h?.phase==='judge'&&h.actor===s)return {judge:true}
 return null
}
export function actParty(r,s,action,value){
 const h=r.hand,l=legalParty(r,s)
 if(l?.pick&&action==='submit'&&Array.isArray(value)&&value.length===2){
  const [prompt,i]=value
  if(![0,1].includes(prompt)||!Number.isInteger(i)||!h.seats[s][i])throw Error('Pick a prompt and an answer')
  h.entries.push({seat:s,prompt,answer:h.seats[s][i]})
  if(h.entries.length===Object.keys(h.seats).length){
   shuffle(h.entries)
   h.phase='judge'
  }
 }else if(l?.judge&&action==='award'&&Number.isInteger(value)&&h.entries[value]){
  h.winner=value
  const e=h.entries[value],p=r.players.find(p=>p.seat===e.seat)
  p.stack++
  h.log.push(p.name+' wins · '+h.pair[e.prompt]+' / '+e.answer)
  h.phase='complete'
 }else throw Error('That move is unavailable')
}
export function viewParty(r,s){
 const h=r.hand
 if(!h)return null
 const mine=h.entries.find(e=>e.seat===s)
 return {phase:h.phase,actor:h.actor,pair:h.pair,log:h.log,winner:h.winner,
  submitted:h.entries.length,total:Object.keys(h.seats).length,
  cards:h.phase==='pick'?h.seats[s]:undefined,
  mine:mine&&{prompt:mine.prompt,answer:mine.answer},
  entries:h.phase==='pick'?[]:h.entries.map(({prompt,answer,seat})=>
   h.phase==='complete'?{prompt,answer,seat}:{prompt,answer})}
}
