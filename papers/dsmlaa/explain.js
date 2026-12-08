/* Plain-language explanations for the clickable terms in the mathematics section.
   Each entry: title, HTML body (KaTeX \( \) and \[ \] allowed), related keys. */
window.XP = {
howto: ['How these explanations work', String.raw`
<p>Every dotted term in the derivation opens one of these boxes. Each assumes only school algebra and common sense: no prior knowledge of PET, statistics or calculus.</p>
<p>At the bottom of each box are links to related ideas, so you can follow a chain of explanations as far back as you need.</p>`, ['voxel', 'poisson', 'fisher']],

voxel: ['Voxel', String.raw`
<p>A <b>voxel</b> is a 3D pixel: a small cube of the body, here 1 cm on each side. The computer cannot store a continuous body, so it cuts it into about 270,000 cubes and gives each cube two numbers:</p>
<ul><li>\(\lambda_j\): how much radioactive tracer is in cube \(j\) (the <i>activity</i>, the image doctors look at);</li>
<li>\(\mu_j\): how strongly cube \(j\) absorbs 511 keV photons (the <i>attenuation</i>; bone more, lung less, air almost zero).</li></ul>
<p>Reconstruction means finding all these numbers from what the detector measures.</p>`, ['lineint', 'matrix']],

siddon: ['Siddon path lengths', String.raw`
<p>To know how much of each cube a line passes through, you walk along the line and note every place it crosses a cube boundary. The distance between two consecutive crossings is the length inside one cube. This bookkeeping trick is <b>Siddon's algorithm</b> (1985). It gives exact lengths \(g_{ij}\) quickly.</p>`, ['matrix', 'lineint']],

matrix: ['System matrix', String.raw`
<p>A big table: one row per detector line \(i\), one column per voxel \(j\). The entry \(g_{ij}\) is how many centimetres line \(i\) spends inside voxel \(j\). Most entries are zero, because a line only touches a thin tube of voxels.</p>
<p>Multiplying this table by the list of voxel values answers "what does line \(i\) see?" for every line at once. That is called a <b>projection</b>. Going the other way, spreading line values back over the voxels they cross, is a <b>back-projection</b>.</p>`, ['lineint', 'backproj']],

lineint: ['Line integral', String.raw`
<p>An integral along a line is just "add up as you go". Walk along the line and, in every voxel, multiply the absorption strength \(\mu_j\) by the distance you spend there, \(g_{ij}\). The total</p>
\[\ell_i = g_{i1}\mu_1 + g_{i2}\mu_2 + \dots\]
<p>is the total "absorbing power" the line passes through. Example: 20 cm of water (\(\mu = 0.096\) cm⁻¹) gives \(\ell = 1.92\).</p>`, ['beer', 'voxel']],

beer: ['Beer–Lambert law', String.raw`
<p>Each centimetre of tissue absorbs the same <i>fraction</i> of the photons that reach it. If 1 cm lets through 90%, then 2 cm let through 90% of 90% = 81%, 3 cm 72.9%, and so on. Repeated multiplication by the same fraction is an exponential, so the surviving fraction is</p>
\[ e^{-\ell}, \qquad \ell = \text{line integral of } \mu .\]
<p>For 20 cm of water, \(e^{-1.92} \approx 0.15\): only 15% of photons get through. And because exponents add when you multiply, \(e^{-a}e^{-b} = e^{-(a+b)}\): this is why two partial paths combine into the whole line in step 2.</p>`, ['lineint', 'log']],

tof: ['Time of flight (TOF)', String.raw`
<p>The two photons fly in opposite directions at the speed of light. If the annihilation happened closer to one detector, that photon arrives first. Measuring the arrival-time difference tells you roughly <i>where on the line</i> it happened: every 100 ps of difference is 1.5 cm of offset.</p>
<p>The timing is not perfect (here 490 ps, i.e. a few cm of blur), so TOF gives a fuzzy position, modelled as a bell curve (Gaussian) along the line. Without TOF you only know the line, not the position on it.</p>`, ['ambig']],

compton: ['Compton scattering', String.raw`
<p>A photon hits an electron like a billiard ball, gives it some energy and bounces off in a new direction with less energy. The bigger the bounce angle, the more energy is lost: a 511 keV photon bounced straight back keeps only 170 keV.</p>
<p>In plastic scintillators this is the main way photons interact. The energy given to the electron is what the detector in module B records; the photon flies on to module C.</p>`, ['kn']],

kn: ['Klein–Nishina formula', String.raw`
<p>The formula from quantum electrodynamics (1929) that gives the probability of each Compton bounce angle. At 511 keV small forward deflections are most likely, but every angle is possible. The DS-MLAA model does not need it explicitly: it is absorbed into the unknown constant \(\beta\).</p>`, ['compton']],

poisson: ['Poisson counts', String.raw`
<p>Radioactive decays are random. If you expect on average \(\bar y = 100\) counts on a line, you will measure 93 one time, 108 the next. The <b>Poisson distribution</b> describes exactly this kind of counting of independent random events:</p>
\[ P(y \mid \bar y) = \frac{\bar y^{\,y}\, e^{-\bar y}}{y!} .\]
<p>Two facts are all we need: its average is \(\bar y\), and its typical spread (standard deviation) is \(\sqrt{\bar y}\). 100 expected counts fluctuate by about ±10; 10,000 by about ±100, which is relatively much smaller. More counts, less relative noise.</p>`, ['variance', 'loglik']],

log: ['Why take the logarithm', String.raw`
<p>The logarithm turns multiplication into addition: \(\ln(ab) = \ln a + \ln b\), and \(\ln e^{x} = x\). Products of many probabilities become sums, which are far easier to differentiate and to add up over millions of lines.</p>
<p>Taking the log does not move the best answer: if one choice of parameters makes the probability larger, it also makes its logarithm larger.</p>`, ['loglik']],

loglik: ['Log-likelihood and maximum likelihood', String.raw`
<p><b>Likelihood</b> asks: if the body really had these activity and attenuation values, how probable would the data we actually measured be? <b>Maximum likelihood</b> picks the values that make the measured data most probable.</p>
<p>For one line, the probability is the Poisson formula. Its logarithm is \(y\ln\bar y - \bar y - \ln y!\). The last term does not depend on the body, so it is dropped. Lines are independent, so their probabilities multiply and their logarithms add:</p>
\[ L = \sum_i \big(y_i \ln \bar y_i - \bar y_i\big).\]
<p>Sanity check: for one line, \(L\) is largest when \(\bar y = y\) (set the derivative \(y/\bar y - 1\) to zero). The best guess matches the measurement, as it should.</p>`, ['poisson', 'log', 'deriv']],

indep: ['Why the two terms add', String.raw`
<p>If two experiments are independent, the probability of seeing both results is the product of the two probabilities. Logarithms turn that product into a sum. So the log-likelihood of prompts and DS events together is simply the prompt term plus the DS term.</p>
<p>The weight \(\gamma\) then lets you trust one term more than the other. \(\gamma = 1\) is the exact joint likelihood; \(\gamma = 0\) ignores the DS events entirely.</p>`, ['loglik']],

firstorder: ['"To first order"', String.raw`
<p>Zoom in far enough on any smooth curve and it looks like a straight line. "To first order" means: for small changes, keep only the straight-line part and ignore the tiny curved corrections.</p>
<p>Example: \(e^{0.01} = 1.01005\dots \approx 1 + 0.01\). Likewise, a small change \(\delta\bar y\) changes \(\ln \bar y\) by about \(\delta\bar y / \bar y\), the <i>relative</i> change. This turns hard exponential models into simple additions.</p>`, ['deriv', 'log']],

ambig: ['Crosstalk and ambiguity', String.raw`
<p>Imagine a shop reports only its total revenue, price × number sold. If the price doubles and the number sold halves, the total is unchanged: from the total alone you cannot tell the two apart.</p>
<p>Prompts without TOF see only (activity along the line) × (attenuation factor). Raise one, lower the other, and the data look the same. Errors in activity hide in the attenuation image and vice versa: <b>crosstalk</b>. Try it in the crosstalk explorer further down the page.</p>`, ['fisher', 'tof']],

fisher: ['Fisher information, from scratch', String.raw`
<p><b>Question:</b> if a parameter changes a little, can the data tell? Compare the change in the expected count (the <i>signal</i>) with the random fluctuation of the count (the <i>noise</i>).</p>
<ol>
<li>Signal: the expected count moves from \(\bar y\) to \(\bar y + \delta\bar y\).</li>
<li>Noise: a Poisson count fluctuates by about \(\sqrt{\bar y}\).</li>
<li>Signal-to-noise ratio, squared: \(\left(\dfrac{\delta\bar y}{\sqrt{\bar y}}\right)^2 = \dfrac{(\delta\bar y)^2}{\bar y} = \bar y\left(\dfrac{\delta\bar y}{\bar y}\right)^2 .\)</li>
<li>Independent measurements add up their evidence, so sum this over all lines.</li>
</ol>
<p>That sum is the Fisher information. Example: a line with 100 expected counts that changes by 10% has a signal of 10 counts against a noise of 10 counts, a contribution of 1. A thousand such lines give 1000: the change is easily seen.</p>
<p>The squares can never be negative, so the information is zero only if <i>every</i> line's relative change is zero. That is the key to the proof in step 8.</p>`, ['score', 'variance', 'unique']],

score: ['Score', String.raw`
<p>The score is the slope of the log-likelihood with respect to a parameter: how quickly the plausibility of the data changes when you nudge the parameter. For Poisson data it is \((y/\bar y - 1)\,\partial_\theta \bar y\).</p>
<p>On average it is zero at the true value (the data are as likely to push up as down). Its typical size, measured by its variance, is the Fisher information: a big typical slope means the data strongly favour one value.</p>`, ['fisher', 'deriv']],

variance: ['Variance of a Poisson count', String.raw`
<p>Variance measures spread: the average of (measured − expected)². For Poisson counts it equals the mean, \(\mathrm{Var}(y) = \bar y\), so the typical deviation is \(\sqrt{\bar y}\).</p>
<p>This is why the Fisher formula divides by \(\bar y\): the same change of 10 counts is huge on a line expecting 20 counts and invisible on a line expecting 10,000.</p>`, ['poisson', 'fisher']],

unique: ['Locally unique', String.raw`
<p>A problem is <b>locally unique</b> if, near the solution, no other set of parameters explains the data equally well. There may be very different, far-away answers, but you cannot slide away from the solution in any direction without the data noticing.</p>
<p>Fisher information makes this precise: if every small change (every direction) has information greater than zero, every direction is noticed. Mathematically, the Fisher matrix has no zero eigenvalue ("non-singular").</p>`, ['fisher', 'proof']],

support: ['Support', String.raw`
<p>The set of voxels where the reconstruction is allowed to put non-zero values. Here it is the whole field of view, with no body outline given: the method must itself find out that the air around the patient has no activity and no attenuation.</p>`, ['unique']],

proof: ['How to read this proof', String.raw`
<p>The logic is: assume a change is invisible (\(I = 0\)) and show it must be no change at all.</p>
<ol><li>A sum of squares is zero only if each square is zero. (3² + 0² ≠ 0.)</li>
<li>So every DS line and every prompt line must see no relative change.</li>
<li>The three assumptions then remove the remaining loopholes one at a time: first the common shift \(\delta b\), then the attenuation, then the activity.</li></ol>
<p>Nothing is left, so the only invisible change is no change. That is what "locally unique" means.</p>`, ['fisher', 'unique']],

em: ['Expectation-maximization (MLEM)', String.raw`
<p>A classic way to find the maximum-likelihood activity, step by step. The idea fits in one sentence: <b>compare what you measured with what your current guess predicts, and scale each voxel by how well it agrees.</b></p>
<ol><li>Forward-project the current image to predict each event's line, \(\sum_k h_{ek}\lambda_k\).</li>
<li>For each measured event, take 1 / prediction: large where the guess predicted too little.</li>
<li>Back-project these ratios and divide by the sensitivity: this is a correction factor per voxel.</li>
<li>Multiply each voxel by its factor.</li></ol>
<p>If the guess predicts the data perfectly, every factor is 1 and nothing changes. Values stay positive, and each step never makes the likelihood worse.</p>`, ['sens', 'listmode', 'backproj']],

listmode: ['List mode', String.raw`
<p>Instead of counting events into a fixed grid of lines (a sinogram), the scanner keeps a list: one entry per detected event, with its exact line and time stamps. Sums run over events \(e\) rather than over lines \(i\). This keeps the full TOF information and suits the J-PET, which records every interaction.</p>`, ['em', 'tof']],

sens: ['Sensitivity', String.raw`
<p>How likely an annihilation in voxel \(j\) is to be detected at all, summed over all lines through it and including the attenuation on each line. A voxel deep inside the body, with lots of tissue around it, has lower sensitivity. MLEM divides by it so that such voxels are not underestimated.</p>`, ['em', 'beer']],

deriv: ['Derivative', String.raw`
<p>A derivative is a rate: how much the output changes per small change of an input. Rules used here:</p>
<ul><li>\(\dfrac{d}{dx}e^{-ax} = -a\,e^{-ax}\): an exponential's rate is proportional to itself.</li>
<li>\(\dfrac{d}{dx}\ln f = \dfrac{f'}{f}\).</li>
<li>Chain rule: if \(\bar y\) depends on \(\ell\) and \(\ell\) on \(\mu_j\), multiply the rates. Since \(\partial \ell_i/\partial\mu_j = g_{ij}\), we get \(\partial\bar y_i/\partial \mu_j = -g_{ij}\bar y_i\).</li></ul>`, ['gradient', 'firstorder']],

gradient: ['Gradient', String.raw`
<p>The list of derivatives with respect to every voxel. It points "uphill": the direction in which to change the attenuation to make the measured data most likely. A positive entry means "increase \(\mu_j\)".</p>
<p>Here each entry is a back-projection of (predicted − measured) counts: voxels on lines that received fewer counts than predicted are pushed to absorb more.</p>`, ['deriv', 'backproj', 'newton']],

backproj: ['Back-projection', String.raw`
<p>Take a number for every line and smear it back along the line, adding \(g_{ij}\) × (that number) into every voxel the line crosses. Doing this for all lines adds up, in each voxel, the evidence from every line through it. It is the transpose of projection, written \(\mathbf G^{\!\top}\).</p>`, ['matrix', 'gradient']],

curv: ['Curvature', String.raw`
<p>The gradient tells which way is uphill; the curvature (second derivative) tells how quickly the slope changes, i.e. how sharp the peak is. Near a sharp peak you take small steps; near a flat one, larger steps. Knowing both gives a much better step size than the gradient alone.</p>`, ['newton', 'gradient']],

cs: ['Cauchy–Schwarz inequality', String.raw`
<p>The square of a sum is never larger than the number of terms (or here, the total length) times the sum of squares. For example \((a+b)^2 \le 2(a^2+b^2)\), since the difference is \((a-b)^2 \ge 0\).</p>
<p>Applied here, it replaces a curvature that couples all voxels on a line by a safe, slightly larger curvature for each voxel alone. Each voxel can then be updated on its own, cheaply, without overshooting.</p>`, ['curv', 'newton']],

newton: ['Newton step', String.raw`
<p>To find the top of a hill, approximate it near where you stand by a parabola, then jump straight to the parabola's top. The jump is <b>gradient ÷ curvature</b>: steep slope means move far, sharp curve means move carefully.</p>
<p>Equation (11) is exactly this, voxel by voxel, followed by a clip so that \(\mu\) never becomes negative or unphysically large.</p>`, ['gradient', 'curv', 'cs']],

median: ['Median filter', String.raw`
<p>Replace each voxel by the median (middle value) of itself and its 26 neighbours in a 3×3×3 block. Isolated noise spikes disappear, while sharp edges, such as the boundary between lung and soft tissue, are kept better than with simple averaging.</p>`, []],
};
