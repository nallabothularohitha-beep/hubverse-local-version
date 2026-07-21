const admin = require("firebase-admin");
const axios = require("axios");

admin.initializeApp({
  credential: admin.credential.applicationDefault()
});

const emails = `gudivada.parvesh@gmail.com
udaytejalekkala2005@gmail.com
kollavarshithachowdhary@gmail.com
bsrivaishnavi88@gmail.com
gundlapallysravani22@gmail.com
boppanasrineha@gmail.com
chandanayashasvi@gmail.com
eswardivya688@gmail.com
muskanzm4@gmail.com
gogulasonali11@gmail.com
24wh1a0430@bvrithyderabad.edu.in
harinisimhadri7207@gmail.com
nandhisreeja@gmail.com
jaynil.dp24@iiits.in
preethamsaxon2006@gmail.com
mdsaifurrehman948@gmail.com
chandanathogata5@gmail.com
24btecepy0003@pondiuni.ac.in
sanatahseen2915@gmail.com
ujwalachowdary23@gmail.com
rishicode9@gmail.com
deepthictr2006@gmail.com
susmithanaidurajana@gmail.com
smithadevang12@gmail.com
tejaswinitejua112@gmail.com
riya.ch3150@gmail.com
nerigatisirisha@gmail.com
thrishareddy112@gmail.com
sravanibagineni802@gmail.com
reddyramprasad43@gmail.com
bhavyasripeela@gmail.com
anishreddyboppidi@gmail.com
nsmohitha@gmail.com
2420520011@klh.edu.in
mohamedali078612@gmail.com
muddanatarun2006@gmail.com
manchikatlavishnupriya@gmail.com
christi.sherin2004@gmail.com
rajdurgaprasadn@gmail.com
chekuriraashmi@gmail.com
bitlaujwala029@gmail.com
muthyalatarunkumarreddy@gmail.com
thanuja2509@gmail.com
jayamalini.it@gmail.com
avanikakademgari9@gmail.com
shravani.y.2024.ece@rajalakshmi.edu.in
hanunaidu3@gmail.com
24eg502b03@anurag.edu.in
2320090032csit@gmail.com
keerthidv2006@gmail.com
sameer.kenguva.201@gmail.com
mslavanya004@gmail.com
hemantharige01@gmail.com
kaspasahhasrra@gmail.com
satyasigma1729@gmail.com
rishitharishir@gmail.com
ruthikanaidu628@gmail.com
syedshariqsharief@ieee.org
roi.p.nair@gmail.com
blessy_seelum@srmap.edu.in
spoorthiacha@gmail.com
khajeenusrath007@gmail.com
vijaykumard111vk@gmail.com
vamsichintha007@gmail.com
dhavalbahopiya92@gmail.com
shaikmohammadaftab007@gmail.com
pvshreyan11106@gmail.com
sagisreelaasyasavitri@gmail.com
harika_diyya@srmap.edu.in
shreevallin23@gmail.com
eswarirelangi20@gmail.com
shailushamankala01@gmail.com
sunkarapavani01@gmail.com
zohamehreen13@gmail.com
gowri.23ad014@sode-edu.in
sindhus0506@gmail.com
slockahuja321@gmail.com
harshithakogileru@gmail.com
shribalaadhvitha@gmail.com
sathwik.narkedimilli@ieee.org
srujanacr9802@gmail.com
balaji_b@srmap.edu.in
madivadahanuharshitha@gmail.com
lakshmi_prathipati@srmap.edu.in
tejaskumareshan2005@gmail.com
tausif.n.n.73n@gmail.com
sanyuktakamble06@gmail.com
kavinkrishnanc.cs24@rvce.edu.in
sravanikareddy24@gmail.com
vaishnavivasireddi2006@gmail.com
aniruddh.bellur.03@gmail.com
kumarrohith3168@gmail.com
likithaonteru5@gmail.com
prasanna.yeluri@gmail.com
2420049110ece@gmail.com
josnadevineni984@gmail.com
24eg104a48@anurag.edu.in
peddabudhivaishu@gmail.com
rachanamalipatil.ad25@bmsce.ac.in
24eg104a52@anurag.edu.in
23eg102a34@anurag.edu.in
tharunimateti@gmail.com
samyuthachowdary34@gmail.com
mohammadsohail505215@gmail.com
160424735302@mjcollege.ac.in
vikramkrishnasiddharth@gmail.com
thrishikachandragiri@gmail.com
soumyadusa17@gmail.com
praneethsahe@gmail.com
mounikakurukuntla954@gmail.com
poojasribalaga@gmail.com
24eg104a43@anurag.edu.in
242ta04093@ashokacollege.in
sujithaannapaneni06@gmail.com
manjuprisha06@gmail.com
swathiobilisetty@gmail.com
rgsankirtha05@gmail.com
24eg107g58@anurag.edu.in
24311a6202@cs.sreenidhi.edu.in
peggysomuahe@gmail.com
jessysel07@gmail.com
cjpallavi30042007@gmail.com
minhazhussain143@gmail.com
harinivemuru2005@gmail.com
pendemswethapendemswetha@gmail.com
preetivattikuti@gmail.com
durgadevichikkam7@gmail.com
deekshithacg2007@gmail.com
sreevastava2007@gmail.com
sarathe26suryansh@gmail.com
morisettysrinivas28@gmail.com
samanvithananduri7@gmail.com
sathvikamore@gmail.com
b25cm1037@iitj.ac.in
mamathasribana@gmail.com
gomathamaditya07@gmail.com
madhupothuru2006@gmail.com
160723734004@methodist.edu.in
ramsinghhemalatha@gmail.com
palli.sudheerkumar@gmail.com
nivast91@gmail.com
iembudhaditya29@gmail.com
guptanidhi02125@gmail.com
shree.g25@iiits.in
parboni777@gmail.com
sardarneelabha25@gmail.com
24eg107a65@anurag.edu.in
lifewithsamrat@gmail.com
mevikaskulkarni@ieee.org
solachivaishali@gmail.com
aashalakshmi8@gmail.com
disneyharikapalakuru@gmail.com
snehasahai394@gmail.com
krishnavenimothe123@gmail.com
dollysravya.sagi@gmail.com
24311a6253@cs.sreenidhi.edu.in
syedparvezahmad9@gmail.com
renamarlapudi20@gmail.com
23kq1a0455@pace.ac.in
katakamsettybhavyasri@gmail.com
janasaheb743@gmail.com
lakshmansai.katakamsetty@gmail.com
maityshouvik898@gmail.com
23eg105h29@anurag.edu.in
prenitarose@gmail.com
ygeethanjali312@gmail.com
palnatishankarnarayan@gmail.com
ravitejach780@gmail.com
nilesh11022005@gmail.com
basanisaicharan835@gmail.com
snehapusunoor@gmail.com
rsoundarya648@gmail.com
saptarshislg11@gmail.com
syedafouziatanveer19@gmail.com
ganuvasumadu@gmail.com
hamsalasaiamit@gmail.com
24r11a0405@gcet.edu.in
25r15a0401@gcet.edu.in
poornimas@jnnce.ac.in
rohansarkar458@gmail.com
ccharitha0608@gmail.com
rohitkrishnaavijayakumar@gmail.com
saisreenidhikatukuri05@gmail.com
vijaysuryaedu@gmail.com
saipriyanka6145@gmail.com
lakshmisirishaarigela@gmail.com
249xa04166@gprec.ac.in
srustihiremath17@gmail.com
charalabhavya@gmail.com
mayureshnalavade777@gmail.com
satyarthpatel05@gmail.com
jeopardyperson22@gmail.com
architagupta441081@gmail.com
sricharan15ssharma@gmail.com
anusuyadalapati382@gmail.com
vsnadig8705@gmail.com
souvikchel@gmail.com
karunyanavaneethakrishnan@gmail.com
kani10mohan@gmail.com
tejokrishnachennupati@gmail.com
sagnikroyiem@gmail.com
pagenivas@gmail.com
padmarajuvandana756@gmail.com
ayanchowdhury.official.05@gmail.com
shriniwasdasari02@gmail.com
sanjanagowdru23@gmail.com
saibharataravapalli@gmail.com
rajashekarthoutam06@gmail.com
127184015@sastra.ac.in
127184007@sastra.ac.in
parkavi.m.2024.eee@rajalakshmi.edu.in
shwethahari677@gmail.com
srinanishushi@gmail.com
madasihiranya10@gmail.com
1by23ec010@bmsit.in
sindhuyadav887@gmail.com
kashyaparindam41@gmail.com
prapthishettyprapthi@gmail.com
suganya7507@gmail.com
mathiit1729@gmail.com
1hk23ec147@hkbk.edu.in
prasanthi9467@gmail.com
kotindra007@gmail.com
kvidhya9493@gmail.com
vtvijay2006@gmail.com
kavyaasankar182006@gmail.com
himanagasriece2024@gmail.com
soutribose321@gmail.com
dasswastika375@gmail.com
dgp.kau@gmail.com
24eg502c24@anurag.edu.in
allugowrideepgowrideep@gmail.com
nindrapoornima@gmail.com
reddymeghana7419@gmail.com
sstalinrao5555@gmail.com
sadaqaferdous786@gmail.com
ppavale@gmail.com
gadipeakshithagadipe@gmail.com
vijay.tirumani@mlrinstitutions.ac.in
saniharajesh2004@gmail.com
ashrithadulam06@gmail.com
priyareddy8291@gmail.com
divyabitla3@gmail.com
reddyshaliniramdasu@gmail.com
chantibanoth1432@gmail.com
svasudha06@gmail.com
b.balaji@mlrit.ac.in
bsandhyabsandhyarani@gmail.com
msrao.renamala@gmail.com
anilkumarraju125@gmail.com
tirumalabharathkumar7702039@gmail.com
zaheedss2646n@gmail.com
meghanadharmisetti@gmail.com
punithy378@gmail.com
gerrirhode39@gmail.com
ajpavale26@gmail.com
vyshnavigani12@gmail.com
harshitha.b3520@gmail.com
sunidhi.sourabh@gmail.com
ashwakmohammaduser@gmail.com
radhakrishnajannam@gmail.com
nikitachoudhary9526@gmail.com
deepshikamanne@gmail.com
sneharagini08@gmail.com
pavansairaga9@gmail.com
balajipalyam939@gmail.com
srinivas300@gmail.com
gdillilakshmi@gmail.com
snehamurahari319@gmail.com
anchowdary2005@gmail.com
tsrakshitha2005@gmail.com
kedhareswarivala@gmail.com
poojithanarra08@gmail.com
gayathrichennuru7@gmail.com
panuhya49@gmail.com
namratha142005@gmail.com
nataliesasha00@gmail.com
abhithar17@gmail.com
vinuv9930@gmail.com
gurijalasathvika049@gmail.com
nehathakurneha094@gmail.com
tanguturimanisha633@gmail.com
jogi.avinash3692@gmail.com
mohanvamsi340@gmail.com
ram@mlrit.ac.in
24r11a0206@gcet.edu.in
24r11a6692@gcet.edu.in
sudhanshush2004@gmail.com
mandhaditejasri@gmail.com
rasinenigayathri24@gmail.com
iimpana464@gmail.com
tejasreeteja2006@gmail.com
yasaswiniyarramsetty@gmail.com
4201skn@gmail.com
mmohith299@gmail.com
misschinni0308@gmail.com
bharatjnnc@gmail.com
saipriyavala@gmail.com
harshithaammu233@gmail.com
yasaswipothagani52@gmail.com
rohitham400@gmail.com
sahithyachinnu28@gmail.com
iamvamsi00@gmail.com
324103312054@gvpce.ac.in
324103312011@gvpce.ac.in
324103312072@gvpce.ac.in
99230041127@klu.ac.in
maraganichandu28@gmail.com
tejesharveti961@gmail.com
jyoshnavadithya06@gmail.com
anithadontha876@gmail.com
garinesuvani@gmail.com
gayathriinaganti50@gmail.com
subhashishbarik04@gmail.com
kodakantimounika751@gmail.com
nayasowndh05@gmail.com
syedasameena0501@gmail.com
yashaswinivalipeti@gmail.com
hindusai2007@gmail.com
sankar646022@gmail.com
cd967256@gmail.com
324103312090@gvpce.ac.in
samalasupriya57@gmail.com
bhaveshtani@gmail.com
324103312101@gvpce.ac.in
324103312035@gvpce.ac.in
saggurthisathwika@gmail.com
bhavyareddy032@gmail.com
172006kirthanajl@gmail.com
desaipravallika540@gmail.com
chinthaparthithulasi@gmail.com
keerthireddy4184@gmail.com
sultanaanjumshaik6@gmail.com
valagulamjahnavi@gmail.com
srijjasrijja7@gmail.com
rpmadumika@gmail.com
venkatlokesh897@gmail.com
324103312012@gvpce.ac.in
raziyashaikraziya2@gmail.com
yerragorlasandhya@gmail.com
sairaj2471@gmail.com
sjayasree542@gmail.com
priyagirishkumar11@gmail.com
aarimanasachowdary@gmail.com
ahmed.javad.1029@gmail.com
sowmyapujac@gmail.com
23r21a3333@mlrit.ac.in
khushibm05@gmail.com
sabeelullahmd@gmail.com
abrarahammad3@gmail.com
vusha2005@gmail.com
324103312094@gvpce.ac.in
gangothri8709@gmail.com
angelsharon947@gmail.com
thotapoojasreeroyal@gmail.com
ravikantisrihitha@gmail.com
ddivitilekhasree@gmail.com
ksaimadhulika08@gmail.com
shaikakhilabanu72@gmail.com
thotlapreethithotlapreethi@gmail.com
monuika7032@gmail.com
itpkrishnareddy12@gmail.com
ponnagantisreeram9@gmail.com
yc354848@gmail.com
324103312055@gvpce.ac.in
vinaybingi46@gmail.com
24071a05a0@vnrvjiet.in
roytitash78@gmail.com
saiganeshdasari45@gmail.com
sainakshathrabai2006@gmail.com
jayitasaha31dec@gmail.com
j.18.aditidebnath@gmail.com
maniyarsafa64@gmail.com
ayanchavaishnavi@gmail.com
akshayapodila62@gmail.com
venkateshgujjari5083@gmail.com
rsrinidhi1902@gmail.com
keerthims200504@gmail.com
divyeshmadhav657@gmail.com
vishnupenumur@gmail.com
ysneha7660@gmail.com
tejasreekm2006@gmail.com
bynasaiganesh@gmail.com
bhavyabatthala@gmail.com
b24cs137@kitsw.ac.in
billashilpareddy@gmail.com
deepaathi00@gmail.com
karthikmudhiraj659@gmail.com
vijaymohankandi52@gmail.com
uu16045@gmail.com
patvariadhi52@gmail.com
reshmapenumur@gmail.com
kr2825357@gmail.com
stk020106@gmail.com
ratnamani@ieee.org
chandu2020a@gmail.com
porandlashalini1@gmail.com
pranavjayaprakasan@gmail.com
vvenkatagirisandhya@gmail.com
rameshnaikmaloth@gmail.com
sekhercharan@gmail.com
mreddynikithanikitha@gmail.com
chandrakalluru10@gmail.com
garimella.saimanogna@gmail.com
mohammedmusic31@gmail.com
dhondisrinidhi@gmail.com
324103312033@gvpce.ac.in
sravanthijaladi06@gmail.com
vsathyapriyan@gmail.com
sulakshana312ster@gmail.com
pitlavaishnavi858@gmail.com
baratmano7492@gmail.com
joshnareddy508@gmail.com
akulasaimani@gmail.com
24eg504f63@anurag.edu.in
tarak.meruga@ieee.org
24eg504f70@anurag.edu.in
sanvik3007@gmail.com
rushikanomula2008@gmail.com
avanchamadhuri61@mlrit.ac.in
rekhayogananda05@gmail.com
chakalajyoshna57@gmail.com
rupeshborugula@gmail.com
kollyraju54@gmail.com
bharathkanneppa@gmail.com
vivekaluvoju@gmail.com
ajayalakunta63@gmail.com
seamoonamrutha261@gmail.com
zubairchillem515@gmail.com
sanjanareddypunreddy@gmail.com
shalinikalluri9666@gmail.com
m.ashok@mlrit.ac.in
deepaduddela@gmail.com
324103312136@gvpce.ac.in
tasneem050607@gmail.com
24071a0591@vnrvjiet.in
punithsai302@gmail.com
ranginenikeerthi36@gmail.com
jyothishn457@gmail.com
24071a05c4@vnrvjiet.in
thummalaramya3@gmail.com
kmadhupriya639@gmail.com
pallavigaleti@gmail.com
vishnusri2502@gmail.com
bodapatiraghunaidu@gmail.com
syedsaffanahmed1122@gmail.com
rekha190208@gmail.com
akshayappani349@gmail.com
mulavagilireddy@gmail.com
meghanakore7@gmail.com
hemchandar.ec23@krct.ac.in
kalyanapublessy@gmail.com
yashmithapullakhandam@gmail.com
bhavyasree9908@gmail.com
naziyafirdouse093@gmail.com
ganeshrocky198@gmail.com
bchithra261@gmail.com
vkanagarathinamv@gmail.com
reddychetan008@gmail.com
kprasanth052005@gmail.com
rupeshreddy266@gmail.com
arkagdastider@gmail.com
srustip16@gmail.com
kdivyayadav02@gmail.com
satvikareddy7125@gmail.com
nagesh.banda1231@gmail.com
srustik25@gmail.com
kaviyasri.saravanan73@gmail.com
raaghavm2007@gmail.com
vaishnavigr76@gmail.com
lavanyareddyega231@gmail.com
sanvij0101@gmail.com
u.jaanu18@gmail.com
ankanapallithulasibabu@gmail.com
rajsundar1608@gmail.com
tejasweeswayam@gmail.com
shagufthanaz05@gmail.com
saigalla882@gmail.com
balagondashiv@gmail.com
hasini.m006@gmail.com
freefireabi129@gmail.com
poojithamanohar2006@gmail.com
shaikheena20794@gmail.com
nagarjunag@mlrit.ac.in
pranavnd05@gmail.com
rithishnaidu732@gmail.com
veenasarala1234@gmail.com
srikanthvaddepelli9@gmail.com
bhargavshantharaju@gmail.com
bodireddypavani2@gmail.com
krihathichandana@gmail.com
nandyalachandu674@gmail.com
palanisanthikumari06@gmail.com
24eg504f62@anurag.edu.in
rubesh.kkbgr@gmail.com`.split("\n").map(e => e.trim()).filter(e => e);

const publicUrl = "https://storage.googleapis.com/hubverse-8d4e2.firebasestorage.app/posters/skills_internship.png";
const htmlContent = `
  <div style="font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #f0f0f0;">
    <div style="background:#371908;padding:40px;text-align:center;">
      <h1 style="color:#fff;margin:0;font-size:24px;">Hubverse</h1>
    </div>
    <div style="padding:40px;color:#1a1a1a;line-height:1.6;">
      <h2 style="color:#3F2E29;margin-top:0;">🚀 Kickstart Your Career: Hubverse Skills Building Internship is Here!</h2>
      <p>Hey there!</p>
      <p>Are you ready to stop learning theory and start building the real thing?</p>
      <p>We are thrilled to announce the <strong>Hubverse Skills Building Internship</strong>! If you want to get your hands dirty, build out your portfolio, and gain hands-on experience working on live, real-world projects, this is the perfect opportunity for you.</p>
      <p>We are currently looking for passionate individuals for the following roles:</p>
      <ul style="list-style:none;padding:0;">
        <li>💻 <strong>Frontend Developer</strong></li>
        <li>🎨 <strong>UI/UX Developer</strong></li>
        <li>📈 <strong>Marketing</strong></li>
      </ul>
      <p><strong>Details:</strong></p>
      <ul style="padding-left:20px;">
        <li><strong>Duration:</strong> 1 to 2 Months</li>
        <li><strong>Experience:</strong> Hands-on involvement in real projects alongside experienced peers.</li>
      </ul>
      <p style="text-align:center;">
        <img src="${publicUrl}" alt="Internship Poster" style="width:100%;max-width:500px;border-radius:12px;margin:20px 0;"/>
      </p>
      <p>Ready to build the future with us?</p>
      <a href="mailto:support@hubverse.in" style="display:inline-block;padding:14px 28px;background:#8B5A2B;color:white;text-decoration:none;border-radius:12px;font-weight:bold;margin-top:10px;">Apply Now (Send CV)</a>
      <p style="margin-top:24px;font-size:14px;color:#666;">Don't wait—spots are limited, and we can't wait to see what you can build!<br><br><strong>The Hubverse Team</strong></p>
    </div>
  </div>
`;

async function run() {
  try {
    const uid = "rmIT8RlYNYg7k9bOhPxo3un95lm2";
    console.log("Generating custom token for UID:", uid);
    const customToken = await admin.auth().createCustomToken(uid);
    
    console.log("Exchanging custom token for ID token...");
    const apiKey = "AIzaSyD-WRX1l8xhnFbnDiJSKrap_ZEXh9kVm-o";
    const res = await axios.post(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`, {
      token: customToken,
      returnSecureToken: true
    });
    const idToken = res.data.idToken;

    console.log(`Starting to send ${emails.length} emails in batches...`);
    
    const BATCH_SIZE = 10;
    for (let i = 0; i < emails.length; i += BATCH_SIZE) {
      const batch = emails.slice(i, i + BATCH_SIZE);
      console.log(`Sending batch ${i / BATCH_SIZE + 1} (${batch.length} emails)...`);
      
      await Promise.all(batch.map(async (email) => {
        try {
          await axios.post("https://us-central1-hubverse-8d4e2.cloudfunctions.net/sendEmail", {
            data: {
              to: email,
              subject: "🚀 Kickstart Your Career: Hubverse Skills Building Internship is Here!",
              html: htmlContent
            }
          }, {
            headers: {
              "Authorization": `Bearer ${idToken}`,
              "Content-Type": "application/json"
            }
          });
          console.log(`✅ Sent to ${email}`);
        } catch (e) {
          console.error(`❌ Failed to send to ${email}:`, e.response?.data || e.message);
        }
      }));
      
      // small delay to prevent rate limits
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log("Finished sending all emails!");
    process.exit(0);
  } catch (err) {
    console.error("Error:", err.response ? err.response.data : err.message);
    process.exit(1);
  }
}

run();
