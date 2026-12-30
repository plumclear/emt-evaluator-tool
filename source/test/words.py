import sys, re, subprocess, collections
pairs = {
 'cpr': 'Module2/TESS CPR-Evaluator.pdf',
 'med': 'Module2/TESS Mod 2 & 3- Medical-Evaluator.pdf',
 'm1med': 'Module1/Module 1- Patient Assessment Medical-Evaluator.pdf',
 'm1tr': 'Module1/Module 1- Patient Assessment Trauma-Evaluator.pdf',
 'm1vs': 'Module1/Module 1- Vital Signs-Evaluator.pdf',
 'evis': 'Module2/TESS MOD 2 Trauma (Evisceration)-Evaluator.pdf',
 'imp': 'Module2/TESS MOD 2 Trauma (Impaled Object)-Evaluator.pdf',
 'jlb': 'Module2/TESS MOD 2 Trauma (Joint and Long Bone)-Evaluator.pdf',
 'femur': 'Module3/TESS MOD 3 Trauma (Femur Fracture)-Evaluator.pdf',
 'hip': 'Module3/TESS MOD 3 Trauma (Hip Dislocation)-Evaluator.pdf',
 'pelvis': 'Module3/TESS MOD 3 Trauma (Pelvis injury)-Evaluator.pdf',
}
def words(path):
    t = subprocess.run(['pdftotext', '-layout', path, '-'], capture_output=True, text=True).stdout
    t = t.replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"').replace('\u2013', '-')
    return collections.Counter(w for w in re.findall(r"[A-Za-z0-9%'/&.+-]+", t.lower()) if re.search('[a-z]', w))
for k, orig in pairs.items():
    a = words('/home/user/work/pdf/' + orig); b = words('test/out/%s.pdf' % k)
    miss = a - b; extra = b - a
    # ignore repeated page headers in the original
    for w in ['emt','practical','examination','module','exam','medical','patient','assessment','trauma','cpr','revised','december','-','1']:
        miss.pop(w, None)
    print('==', k); print('  in paper, not in tool:', dict(miss)); print('  in tool, not in paper:', dict(extra))
