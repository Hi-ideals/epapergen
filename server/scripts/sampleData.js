// Sample content for testing (original text written for this project).
const p = (...paras) => paras.map((t) => `<p>${t}</p>`).join('');

export const CATEGORIES = [
  { name: 'Front Page', slug: 'front', color: '#b91c1c' },
  { name: 'State', slug: 'state', color: '#1d4ed8' },
  { name: 'National', slug: 'national', color: '#b91c1c' },
  { name: 'World', slug: 'world', color: '#0f766e' },
  { name: 'Business', slug: 'business', color: '#c2410c' },
  { name: 'Sports', slug: 'sports', color: '#15803d' },
  { name: 'Editorial', slug: 'editorial', color: '#7c2d12' },
  { name: 'Opinion', slug: 'opinion', color: '#6d28d9' },
  { name: 'Technology', slug: 'technology', color: '#0369a1' },
  { name: 'City', slug: 'city', color: '#be185d' },
];

// image keys refer to generated sample photos in seed.js
export const ARTICLES = [
  {
    key: 'metro', category: 'city', priority: 1, language: 'en', image: 'skyline',
    headline: 'Metro Phase 3 Gets Green Signal, 44 km Network to Link Outer Ring Road Tech Parks',
    subheadline: 'Two new corridors, 31 stations and a target completion date of 2029; the state promises feeder buses from day one',
    author: 'Ananya Rao', caption: 'Commuters at a crowded interchange station during the evening peak on Friday.', credit: 'Staff Photographer',
    short: 'The state cabinet approved the third phase of the metro network on Friday.',
    body: p(
      'The state cabinet on Friday approved the third phase of the city metro project, clearing the way for two new corridors that together add 44.6 km of elevated track and 31 stations to the network. The decision ends nearly two years of revisions to the detailed project report and comes after repeated demands from residents and technology companies along the Outer Ring Road.',
      'Officials said the first corridor will run from the western industrial belt to the airport road junction, while the second will connect the southern residential suburbs to the eastern technology parks. Together, the lines are expected to carry about 9.5 lakh passengers a day within three years of opening.',
      '“This is the single largest public transport investment the city has seen,” the Urban Development Minister told reporters after the meeting. “We have learnt from the delays of earlier phases. Land acquisition will be completed before civil contracts are awarded, and every station will have a feeder bus bay from the first day of operation.”',
      'The estimated cost of the project is ₹15,611 crore, to be shared between the state and the Centre, with the remainder raised through multilateral loans. The metro corporation has already begun soil testing at eleven locations, and tenders for the first package of viaducts are expected to be floated within ninety days.',
      'Urban planners welcomed the approval but cautioned that last-mile connectivity would decide the project’s success. A study by a city-based mobility research group found that nearly 40 per cent of potential riders on existing lines chose private vehicles because walking routes to stations were unsafe or unpaved.',
      '“Stations cannot be islands,” said a senior researcher with the group. “The money spent on footpaths, crossings and cycle parking around a station is tiny compared with the cost of the viaduct, but it determines whether people actually use it.”',
      'The corporation said it would publish station-area plans for public comment before construction begins. It has also proposed an integrated ticket that would allow commuters to transfer between metro and city buses without paying twice, a long-standing demand of commuter groups.',
      'Traffic police said diversions would be announced corridor by corridor, and that construction on the busiest stretch would be carried out largely at night to limit disruption. Residents’ associations in the southern suburbs have asked for advance notice of road closures and for noise limits to be enforced strictly.',
      'Business associations representing technology companies said the new lines could cut average commute times on the Outer Ring Road by up to forty minutes. Several firms have said they will reconsider return-to-office plans once the corridors open.',
    ),
  },
  {
    key: 'monsoon', category: 'state', priority: 2, language: 'kn', image: 'fields',
    headline: 'ರಾಜ್ಯದಲ್ಲಿ ಉತ್ತಮ ಮುಂಗಾರು: ಜಲಾಶಯಗಳು ಭರ್ತಿ, ರೈತರ ಮುಖದಲ್ಲಿ ಮಂದಹಾಸ',
    subheadline: 'ಕಾವೇರಿ ಮತ್ತು ಕೃಷ್ಣಾ ಕಣಿವೆಯ ಪ್ರಮುಖ ಜಲಾಶಯಗಳಲ್ಲಿ ಶೇ 90ಕ್ಕಿಂತ ಹೆಚ್ಚು ನೀರು ಸಂಗ್ರಹ',
    author: 'ಸುರೇಶ್ ಕುಮಾರ್', caption: 'ಮಂಡ್ಯ ಜಿಲ್ಲೆಯ ಗದ್ದೆಗಳಲ್ಲಿ ನಾಟಿ ಕಾರ್ಯದಲ್ಲಿ ತೊಡಗಿರುವ ರೈತರು.', credit: 'ಪತ್ರಿಕೆ ಚಿತ್ರ',
    short: 'ಈ ವರ್ಷ ಮುಂಗಾರು ಮಳೆ ವಾಡಿಕೆಗಿಂತ ಹೆಚ್ಚಾಗಿ ಸುರಿದಿದೆ.',
    body: p(
      'ಈ ಬಾರಿ ಮುಂಗಾರು ಮಳೆ ರಾಜ್ಯದಾದ್ಯಂತ ವಾಡಿಕೆಗಿಂತ ಶೇ 18ರಷ್ಟು ಹೆಚ್ಚು ಸುರಿದಿದ್ದು, ಕಾವೇರಿ ಮತ್ತು ಕೃಷ್ಣಾ ಕಣಿವೆಯ ಪ್ರಮುಖ ಜಲಾಶಯಗಳು ಬಹುತೇಕ ಭರ್ತಿಯಾಗಿವೆ. ಕೃಷ್ಣರಾಜಸಾಗರ, ಕಬಿನಿ, ಹಾರಂಗಿ ಹಾಗೂ ಆಲಮಟ್ಟಿ ಜಲಾಶಯಗಳಲ್ಲಿ ಶೇ 90ಕ್ಕಿಂತ ಹೆಚ್ಚು ನೀರು ಸಂಗ್ರಹವಾಗಿದೆ ಎಂದು ಜಲಸಂಪನ್ಮೂಲ ಇಲಾಖೆ ತಿಳಿಸಿದೆ.',
      'ಕಳೆದ ಎರಡು ವರ್ಷಗಳಿಂದ ಬರಗಾಲದಿಂದ ತತ್ತರಿಸಿದ್ದ ರೈತರಿಗೆ ಈ ಬಾರಿಯ ಮಳೆ ಹೊಸ ಭರವಸೆ ತಂದಿದೆ. ಭತ್ತ, ರಾಗಿ, ಮೆಕ್ಕೆಜೋಳ ಮತ್ತು ಕಬ್ಬಿನ ಬಿತ್ತನೆ ಪ್ರಮಾಣ ಕಳೆದ ವರ್ಷಕ್ಕಿಂತ ಗಣನೀಯವಾಗಿ ಹೆಚ್ಚಾಗಿದೆ ಎಂದು ಕೃಷಿ ಇಲಾಖೆಯ ಅಧಿಕಾರಿಗಳು ಹೇಳಿದ್ದಾರೆ.',
      '“ಮೂರು ವರ್ಷಗಳ ನಂತರ ನಮ್ಮ ಕೆರೆ ತುಂಬಿದೆ. ಈ ಬಾರಿ ಎರಡು ಬೆಳೆ ತೆಗೆಯುವ ವಿಶ್ವಾಸವಿದೆ,” ಎಂದು ಮಂಡ್ಯ ತಾಲ್ಲೂಕಿನ ರೈತ ಮಹಾದೇವಪ್ಪ ಸಂತಸ ವ್ಯಕ್ತಪಡಿಸಿದರು.',
      'ಆದರೆ ಕರಾವಳಿ ಮತ್ತು ಮಲೆನಾಡು ಜಿಲ್ಲೆಗಳಲ್ಲಿ ಭಾರಿ ಮಳೆಯಿಂದ ಕೆಲವು ಕಡೆ ಭೂಕುಸಿತ ಮತ್ತು ಬೆಳೆ ಹಾನಿ ಸಂಭವಿಸಿದೆ. ಹಾನಿಗೊಳಗಾದ ಕುಟುಂಬಗಳಿಗೆ ತಕ್ಷಣ ಪರಿಹಾರ ವಿತರಿಸುವಂತೆ ಜಿಲ್ಲಾಧಿಕಾರಿಗಳಿಗೆ ಸೂಚನೆ ನೀಡಲಾಗಿದೆ ಎಂದು ಕಂದಾಯ ಸಚಿವರು ತಿಳಿಸಿದ್ದಾರೆ.',
      'ಜಲಾಶಯಗಳಿಂದ ಹೊರಹರಿವು ಹೆಚ್ಚಿಸಿರುವುದರಿಂದ ನದಿ ತೀರದ ಗ್ರಾಮಗಳ ಜನರು ಎಚ್ಚರಿಕೆಯಿಂದಿರಬೇಕು ಎಂದು ಜಿಲ್ಲಾಡಳಿತ ಮನವಿ ಮಾಡಿದೆ. ಮುಂದಿನ ಮೂರು ದಿನ ರಾಜ್ಯದ ಹಲವೆಡೆ ಸಾಧಾರಣ ಮಳೆಯಾಗುವ ಸಾಧ್ಯತೆಯಿದೆ ಎಂದು ಹವಾಮಾನ ಇಲಾಖೆ ಮುನ್ಸೂಚನೆ ನೀಡಿದೆ.',
    ),
  },
  {
    key: 'startup', category: 'business', priority: 2, language: 'en', image: 'office',
    headline: 'City Start-ups Raise Record ₹21,400 Crore in Quarter as Deep-Tech Funding Surges',
    subheadline: 'Semiconductor design, climate tech and AI tooling lead the rebound; late-stage deals remain scarce',
    author: 'Business Bureau', caption: 'Engineers at a chip-design start-up in the eastern technology corridor.', credit: 'Company handout',
    body: p(
      'Start-ups headquartered in the city raised ₹21,400 crore across 212 deals in the July–September quarter, the highest quarterly total in three years, according to data compiled by an industry tracker. Deep-technology companies accounted for more than a third of the money raised.',
      'Semiconductor design firms, climate-technology ventures and companies building tools for artificial intelligence developers drew the largest cheques. Investors said the shift reflected a growing preference for businesses with defensible intellectual property over consumer apps that compete mainly on discounts.',
      '“The founders we meet now are often former researchers with ten or fifteen years in the industry,” said a partner at an early-stage venture fund. “They are slower to scale, but the businesses are much harder to copy.”',
      'Late-stage funding, however, remained subdued. Only four rounds above $100 million were recorded in the quarter, and several companies that raised money at high valuations in 2021 continue to struggle to raise fresh capital without cutting their price.',
      'The state’s new semiconductor policy, which offers capital subsidies and fast-track approvals for design centres, was cited by several founders as a reason for staying in the city instead of moving abroad.',
    ),
  },
  {
    key: 'cricket', category: 'sports', priority: 2, language: 'en', image: 'stadium',
    headline: 'Spinners Bowl State Into Ranji Final With Dramatic Last-Session Win',
    subheadline: 'Left-arm spinner takes 7 for 41 as the visitors collapse from 182 for 3 to 231 all out',
    author: 'Sports Desk', caption: 'Players celebrate after the final wicket fell on the fifth day.', credit: 'Sports Photo Service',
    body: p(
      'Needing seven wickets in the final session with the visitors seemingly coasting at 182 for three, the state side produced a stunning collapse to win the semi-final by 46 runs and reach the Ranji Trophy final for the first time in six seasons.',
      'Left-arm spinner Karthik Gowda was the architect of the turnaround, finishing with seven for 41 on a pitch that had offered little assistance for four days. He removed the set opener with a delivery that drifted in and turned sharply past the outside edge, triggering a slide in which the last seven wickets fell for 49 runs.',
      '“The ball started gripping only after tea,” Gowda said. “The captain told me to keep it simple, bowl the same line and let the pitch do the rest. I did not expect it to happen so quickly.”',
      'The captain praised the bowlers for their patience. “We had a plan for every batter and we stuck to it even when they were scoring freely in the morning,” he said. “This team has worked very hard for this.”',
      'The final will be played at the home ground from next Thursday. The state association said tickets would be free for students and that additional stands would be opened to accommodate the expected crowd.',
    ),
  },
  {
    key: 'hindi', category: 'national', priority: 3, language: 'hi', image: 'market',
    headline: 'त्योहारी सीज़न में बाज़ारों में रौनक, छोटे व्यापारियों की बिक्री में बढ़ोतरी',
    subheadline: 'डिजिटल भुगतान का हिस्सा बढ़कर 64 प्रतिशत तक पहुँचा',
    author: 'संवाददाता', caption: 'त्योहार से पहले शहर के पुराने बाज़ार में खरीदारों की भीड़।', credit: 'फाइल फोटो',
    body: p(
      'त्योहारी सीज़न की शुरुआत के साथ ही देश के प्रमुख शहरों के बाज़ारों में ग्राहकों की भीड़ लौट आई है। व्यापारियों के संगठनों के अनुसार इस बार कपड़ों, इलेक्ट्रॉनिक सामान और मिठाइयों की बिक्री पिछले साल की तुलना में लगभग 12 प्रतिशत अधिक रही है।',
      'छोटे दुकानदारों का कहना है कि इस साल ग्राहकों ने ऑनलाइन खरीदारी के साथ-साथ स्थानीय बाज़ारों पर भी भरोसा जताया है। एक कपड़ा व्यापारी ने बताया कि ग्राहक अब कीमत के साथ गुणवत्ता और भरोसेमंद सेवा को भी महत्व दे रहे हैं।',
      'डिजिटल भुगतान का हिस्सा भी तेज़ी से बढ़ा है। व्यापार संघ के सर्वेक्षण के अनुसार कुल लेन-देन में से 64 प्रतिशत भुगतान यूपीआई और कार्ड के माध्यम से हुआ है। व्यापारियों ने सरकार से छोटे दुकानदारों के लिए आसान ऋण सुविधा की माँग की है।',
    ),
  },
  {
    key: 'football', category: 'sports', priority: 3, language: 'kn', image: 'football',
    headline: 'ಸಂತೋಷ್ ಟ್ರೋಫಿ: ಕರ್ನಾಟಕಕ್ಕೆ ರೋಚಕ ಜಯ',
    subheadline: 'ಕೊನೆಯ ನಿಮಿಷದ ಗೋಲಿನಿಂದ ಸೆಮಿಫೈನಲ್ ಪ್ರವೇಶ',
    author: 'ಕ್ರೀಡಾ ವರದಿಗಾರ', caption: 'ಗೆಲುವಿನ ಗೋಲು ಬಾರಿಸಿದ ನಂತರ ಸಂಭ್ರಮಿಸುತ್ತಿರುವ ಆಟಗಾರರು.', credit: 'ಪತ್ರಿಕೆ ಚಿತ್ರ',
    body: p(
      'ಸಂತೋಷ್ ಟ್ರೋಫಿ ಫುಟ್‌ಬಾಲ್ ಟೂರ್ನಿಯ ಕ್ವಾರ್ಟರ್ ಫೈನಲ್ ಪಂದ್ಯದಲ್ಲಿ ಕರ್ನಾಟಕ ತಂಡವು 2–1 ಗೋಲುಗಳಿಂದ ಜಯ ಸಾಧಿಸಿ ಸೆಮಿಫೈನಲ್ ಪ್ರವೇಶಿಸಿತು. ಪಂದ್ಯ ಮುಗಿಯಲು ಕೇವಲ ಎರಡು ನಿಮಿಷ ಬಾಕಿ ಇರುವಾಗ ಮಿಡ್‌ಫೀಲ್ಡರ್ ಅಭಿಷೇಕ್ ಬಾರಿಸಿದ ಗೋಲು ತಂಡದ ಗೆಲುವಿಗೆ ಕಾರಣವಾಯಿತು.',
      'ಮೊದಲಾರ್ಧದಲ್ಲಿ ಎದುರಾಳಿ ತಂಡ ಮುನ್ನಡೆ ಸಾಧಿಸಿತ್ತು. ವಿರಾಮದ ನಂತರ ಆಕ್ರಮಣಕಾರಿ ಆಟ ಪ್ರದರ್ಶಿಸಿದ ಕರ್ನಾಟಕದ ಆಟಗಾರರು 63ನೇ ನಿಮಿಷದಲ್ಲಿ ಸಮಬಲ ಸಾಧಿಸಿದರು. ಪ್ರೇಕ್ಷಕರ ಉತ್ಸಾಹದ ನಡುವೆ ತಂಡ ಕೊನೆಯವರೆಗೂ ಹೋರಾಟ ನಡೆಸಿತು.',
      '“ಆಟಗಾರರು ಎಂದಿಗೂ ಭರವಸೆ ಕಳೆದುಕೊಳ್ಳಲಿಲ್ಲ. ಈ ಗೆಲುವು ಇಡೀ ತಂಡದ ಶ್ರಮದ ಫಲ,” ಎಂದು ತರಬೇತುದಾರರು ಪ್ರತಿಕ್ರಿಯಿಸಿದರು. ಸೆಮಿಫೈನಲ್ ಪಂದ್ಯ ಭಾನುವಾರ ನಡೆಯಲಿದೆ.',
    ),
  },
  {
    key: 'rupee', category: 'business', priority: 3, language: 'en', image: null,
    headline: 'Rupee Steadies as Exporters Book Gains; Bond Yields Ease Ahead of Policy Review',
    author: 'Markets Reporter',
    body: p(
      'The rupee ended little changed on Friday as dollar sales by exporters offset demand from oil importers. Traders said the currency was likely to remain in a narrow range until the central bank’s policy review next week.',
      'Government bond yields eased by four basis points, tracking a fall in global crude prices and softer-than-expected retail inflation data released earlier in the week. The benchmark ten-year yield closed at its lowest level in two months.',
      'Analysts said a pause in rates was widely expected, but that the commentary on liquidity and food prices would be watched closely. Several economists have raised their growth forecasts for the year after strong tax collections in the first half.',
    ),
  },
  {
    key: 'editorial1', category: 'editorial', priority: 1, language: 'en', image: null,
    headline: 'Footpaths First: The Real Test of a Metro City',
    author: 'Editorial',
    body: p(
      'The approval of the metro’s third phase is welcome, and long overdue. But the city should resist the temptation to treat the viaduct as the finish line. A metro line is only as useful as the walk to its nearest station, and on that measure the city has a great deal of catching up to do.',
      'Commuters on existing lines know the problem well. Stations open onto arterial roads without crossings; footpaths end abruptly or are taken over by parked vehicles; bus stops are placed far from station exits. Each of these failures pushes people back into cars and two-wheelers, defeating the purpose of a multi-thousand-crore investment.',
      'The fix is neither expensive nor technically difficult. Continuous, level footpaths within a kilometre of every station, safe signalised crossings, shaded walkways and secure cycle parking would cost a small fraction of a single kilometre of elevated track. What has been missing is ownership: footpaths belong to one agency, roads to another, buses to a third and the metro to a fourth.',
      'The government should make a single authority accountable for station-area access and give it the money and the powers to deliver. It should also commit to publishing walkability audits for every station before and after the new lines open, so that citizens can judge progress for themselves.',
      'Cities are ultimately judged by how easily ordinary people can move through them. If the third phase is built with that principle at its centre, it could transform daily life for lakhs of commuters. If it is not, it will become another expensive line on the map.',
    ),
  },
  {
    key: 'editorial2', category: 'opinion', priority: 2, language: 'kn', image: null,
    headline: 'ಕನ್ನಡ ಶಾಲೆಗಳನ್ನು ಉಳಿಸುವ ಹೊಣೆ ಎಲ್ಲರದು',
    author: 'ಡಾ. ಮೀನಾಕ್ಷಿ ಭಟ್',
    body: p(
      'ರಾಜ್ಯದ ಹಲವು ಗ್ರಾಮೀಣ ಕನ್ನಡ ಶಾಲೆಗಳು ವಿದ್ಯಾರ್ಥಿಗಳ ಕೊರತೆಯಿಂದ ಮುಚ್ಚುವ ಹಂತ ತಲುಪಿವೆ. ಇದು ಕೇವಲ ಶಿಕ್ಷಣ ಇಲಾಖೆಯ ಸಮಸ್ಯೆಯಲ್ಲ, ಇಡೀ ಸಮಾಜದ ಸಮಸ್ಯೆ. ಮಾತೃಭಾಷೆಯಲ್ಲಿ ಕಲಿಕೆ ಮಕ್ಕಳ ಚಿಂತನಾ ಶಕ್ತಿಯನ್ನು ಬೆಳೆಸುತ್ತದೆ ಎಂಬುದನ್ನು ಅನೇಕ ಅಧ್ಯಯನಗಳು ಸಾಬೀತುಪಡಿಸಿವೆ.',
      'ಶಾಲೆಗಳಿಗೆ ಉತ್ತಮ ಮೂಲಸೌಕರ್ಯ, ಸಾಕಷ್ಟು ಶಿಕ್ಷಕರು ಮತ್ತು ಆಧುನಿಕ ಕಲಿಕಾ ಸಾಧನಗಳನ್ನು ಒದಗಿಸಿದರೆ ಪೋಷಕರ ವಿಶ್ವಾಸ ಮರಳಿ ಗಳಿಸಬಹುದು. ಇಂಗ್ಲಿಷ್ ಅನ್ನು ಒಂದು ಭಾಷೆಯಾಗಿ ಚೆನ್ನಾಗಿ ಕಲಿಸುವುದು ಮತ್ತು ಕನ್ನಡ ಮಾಧ್ಯಮವನ್ನು ಉಳಿಸಿಕೊಳ್ಳುವುದು ಪರಸ್ಪರ ವಿರೋಧಿಯಲ್ಲ.',
      'ಸ್ಥಳೀಯ ಸಮುದಾಯಗಳು, ಹಳೆಯ ವಿದ್ಯಾರ್ಥಿಗಳು ಮತ್ತು ಉದ್ಯಮಗಳು ಶಾಲೆಗಳನ್ನು ದತ್ತು ಪಡೆದು ಬೆಂಬಲಿಸುವ ಯೋಜನೆಗಳು ಕೆಲವು ಜಿಲ್ಲೆಗಳಲ್ಲಿ ಯಶಸ್ವಿಯಾಗಿವೆ. ಇಂತಹ ಮಾದರಿಗಳನ್ನು ರಾಜ್ಯದಾದ್ಯಂತ ವಿಸ್ತರಿಸುವ ಅಗತ್ಯವಿದೆ.',
    ),
  },
  {
    key: 'tech', category: 'technology', priority: 3, language: 'en', image: 'circuit',
    headline: 'State Launches Open Data Portal With 1,200 Public Datasets',
    author: 'Technology Desk', caption: 'The portal’s dashboard shows live data on bus arrivals and air quality.', credit: 'Screenshot',
    body: p(
      'The state government on Thursday launched an open data portal that publishes more than 1,200 datasets, ranging from bus arrival times and air-quality readings to school enrolment and land records, in machine-readable formats.',
      'Officials said the portal would be updated automatically from departmental systems and that developers could access most datasets through free programming interfaces. Student hackathons will be held in four cities to encourage the creation of useful applications.',
      'Privacy advocates welcomed the move but urged the government to publish clear rules on anonymisation, particularly for health and welfare data.',
    ),
  },
  {
    key: 'world', category: 'world', priority: 4, language: 'en', image: 'mountains',
    headline: 'Climate Talks Close With Pledge on Adaptation Finance',
    author: 'Agencies', caption: 'Glacier-fed rivers are among the most vulnerable to rising temperatures.', credit: 'Agency photo',
    body: p(
      'Negotiators from nearly 190 countries agreed on Saturday to double funding for climate adaptation in developing nations by 2030, after talks ran more than a day beyond schedule.',
      'The agreement sets up a new reporting framework for adaptation spending, but stops short of the binding targets sought by small island states. Delegates from several Asian countries said the money would be critical for protecting farmers and coastal cities from more frequent floods and heatwaves.',
    ),
  },
  {
    key: 'brief1', category: 'city', priority: 5, language: 'en', image: null,
    headline: 'Lake Walkway Reopens After Repairs',
    author: '',
    body: p('The 3.2 km walkway around the city’s largest lake reopened on Saturday morning after three months of repairs. The parks department said new lighting, drinking-water points and accessible ramps have been added, and that the walkway will be open from 5 am to 9 pm daily.'),
  },
  {
    key: 'brief2', category: 'city', priority: 5, language: 'kn', image: null,
    headline: 'ನಾಳೆ ಕೆಲವು ಬಡಾವಣೆಗಳಲ್ಲಿ ವಿದ್ಯುತ್ ವ್ಯತ್ಯಯ',
    author: '',
    body: p('ನಿರ್ವಹಣಾ ಕಾಮಗಾರಿ ಹಿನ್ನೆಲೆಯಲ್ಲಿ ನಗರದ ದಕ್ಷಿಣ ಭಾಗದ ಕೆಲವು ಬಡಾವಣೆಗಳಲ್ಲಿ ಭಾನುವಾರ ಬೆಳಿಗ್ಗೆ 10ರಿಂದ ಸಂಜೆ 4ರವರೆಗೆ ವಿದ್ಯುತ್ ಪೂರೈಕೆಯಲ್ಲಿ ವ್ಯತ್ಯಯವಾಗಲಿದೆ ಎಂದು ವಿದ್ಯುತ್ ಸರಬರಾಜು ಕಂಪನಿ ತಿಳಿಸಿದೆ. ಸಾರ್ವಜನಿಕರು ಸಹಕರಿಸುವಂತೆ ಕೋರಲಾಗಿದೆ.'),
  },
];

export const ADS = [
  { name: 'Festival Sale Banner', client_name: 'Sample Retail Co.', size_type: 'banner-h', design: { background: '#fef3c7', accent: '#b91c1c', textColor: '#111827', title: 'FESTIVAL SALE — UP TO 50% OFF', body: 'Electronics • Fashion • Home', contact: 'Visit any store this weekend • www.example.com' } },
  { name: 'Apartment Launch', client_name: 'Sample Builders', size_type: 'quarter', design: { background: '#ecfeff', accent: '#0e7490', textColor: '#0f172a', title: 'Homes Near the New Metro', body: '2 & 3 BHK apartments, 300 m from the upcoming station. Possession 2027. Bank loans available.', contact: 'Call 080-0000 0000' } },
  { name: 'Education Fair', client_name: 'Sample Education Trust', size_type: 'half', design: { background: '#eef2ff', accent: '#4338ca', textColor: '#111827', title: 'ಶಿಕ್ಷಣ ಮೇಳ 2026 • Education Fair', body: 'Meet 120+ colleges and universities under one roof. Free career counselling, scholarship guidance and entrance exam workshops.', contact: 'Palace Grounds • Sat & Sun • Free entry' } },
  { name: 'Tutor Wanted', client_name: 'Private', size_type: 'classified', design: { background: '#ffffff', accent: '#111827', textColor: '#111827', title: 'WANTED', body: 'Maths tutor for Class X, evenings, south city.', contact: 'Ph: 98450 00000' } },
  { name: 'House for Rent', client_name: 'Private', size_type: 'classified', design: { background: '#ffffff', accent: '#111827', textColor: '#111827', title: 'TO LET', body: '2 BHK, 1100 sq ft, near lake. Family preferred.', contact: 'Ph: 99000 00000' } },
  { name: 'Car Service Offer', client_name: 'Sample Motors', size_type: 'banner-v', design: { background: '#111827', accent: '#facc15', textColor: '#f9fafb', title: 'FREE CAR CHECK-UP', body: '40-point inspection. Monsoon special. All brands welcome.', contact: 'Book: 1800-000-000' } },
];
