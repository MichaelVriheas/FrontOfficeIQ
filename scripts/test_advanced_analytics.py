import unittest
from advanced_analytics import batting, pitching, context
class AnalyticsTests(unittest.TestCase):
    def test_woba(self):
        s=batting(dict(ab=90,bb=10,ibb=2,hbp=1,sf=1,h=30,hr=5,pa=102,sb=8,cs=2,so=20,**{'2b':5,'3b':1}),2026)
        expected=(.698*8+.729+.890*19+1.261*5+1.596+2.049*5)/100
        self.assertAlmostEqual(s['woba'],expected,places=5)
        self.assertEqual(s['sb_rate'],.8)
        self.assertEqual(s['tb'],52)
    def test_missing(self):
        self.assertNotIn('woba',batting({'ab':100,'bb':10},2026))
        self.assertNotIn('k9',pitching({'ipouts':0,'so':1}))
    def test_rates(self):
        s=pitching({'ipouts':300,'so':100,'bb':20,'hr':10,'h':70,'bfp':400})
        self.assertEqual(s['k9'],9)
        self.assertEqual(s['bb_rate'],.05)
        self.assertEqual(context({'era':3},{'era':4},'pitch')['era_index'],75)
if __name__=='__main__': unittest.main()
