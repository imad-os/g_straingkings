# City bot: drive report

Run 2026-12-01 09:41 UTC, 37.1 min: 99.3 km driven in 236 game minutes, 748 of 15815 drivable streets (1035 km of street), 137 times put back; starts: Boulevard Pasteur, Tanger Free Zone, Route de Rabat, Charf-Mghogha, Sidi Amar, Bni Makada.

Traffic and people were off (the street surface and the walls only). Each type is counted once per 30 m.

![map](map.png)

| Type | Count | What |
|---|---:|---|
| wheelOff | 124 | A wheel off the ground over 0.15 s, the wheel nearly straight (not a corner) |
| airborne | 14 | All four wheels off the ground |
| jolt | 25 | The body pitching or rolling faster than 1.4 rad/s (a step or a kink in the surface) |
| bump | 1 | The vertical speed changing over 3 m/s in a step (a knock from below) |
| hitWall | 5 | A building hit while on the street’s line |
| stopNothing | 0 | Over 4 m/s lost in 0.3 s, no brake, nothing hit |
| offAsphalt | 1 | Off the drawn asphalt over 0.6 s on the street’s line |
| stuck | 32 | Under 3 m in 6 s (put back 25 m on) |
| deadEnd | 30 | A street end with no way on for a car |
| lost | 2 | The car ended far from the street’s line (put back) |

## By district

| District | Findings |
|---|---|
| Tanger el Balia | stuck 9, wheelOff 13, airborne 2, hitWall 2, deadEnd 9, jolt 3 |
| Dradeb | airborne 1, stuck 2, wheelOff 20, hitWall 1, deadEnd 3, jolt 4 |
| Charf-Mghogha | stuck 7, wheelOff 12, airborne 1, deadEnd 3, hitWall 1, jolt 4 |
| Marstarkhouch | stuck 2, wheelOff 11, airborne 2, deadEnd 2, jolt 4 |
| Boulevard Pasteur | wheelOff 12, airborne 2, jolt 1 |
| Bni Makada | airborne 2, bump 1, jolt 2, wheelOff 8, deadEnd 1 |
| Beni Ouriaghel | stuck 1, wheelOff 9, jolt 4 |
| Moulay Ismaïl | stuck 1, wheelOff 7, deadEnd 1, jolt 1, airborne 2 |
| Tanger Free Zone | stuck 3, wheelOff 3, deadEnd 3 |
| Marchan | stuck 4, lost 1, deadEnd 3 |
| Casabarata | stuck 3, lost 1, deadEnd 3, wheelOff 1 |
| Boukhalef | wheelOff 6, deadEnd 1, hitWall 1 |
| Moujahidine | wheelOff 6, airborne 1, jolt 1 |
| Sidi Amar | wheelOff 5, deadEnd 1 |
| Dar Barroud | airborne 1, wheelOff 2, jolt 1 |
| Mesnana Golf | wheelOff 4 |
| Route de Rabat | wheelOff 1, offAsphalt 1 |
| Iberia | wheelOff 2 |
| Kasbah | wheelOff 1 |
| Malabata | wheelOff 1 |

## airborne (14)

- **1** sev 5 · in the air 0.65 s at 44 km/h · La Corniche, Dar Barroud · `?dev&car&at=318.2,-913.6,3,999` · [picture](shots/airborne-1.jpg)
- **2** sev 5 · in the air 0.63 s at 34 km/h · Rue Banafsay, Dradeb · `?dev&car&at=-2710.6,-225.1,3,999` · [picture](shots/airborne-2.jpg)
- **3** sev 5 · in the air 2.33 s at 14 km/h · (unnamed), Bni Makada · `?dev&car&at=-905.1,3870.5,3,999` · [picture](shots/airborne-3.jpg)
- **113** sev 3 · in the air 0.32 s at 36 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4242.1,1875.3,3,999` · [picture](shots/airborne-113.jpg)
- **114** sev 3 · in the air 0.38 s at 13 km/h · Rue Al-Moujahidine, Marstarkhouch · `?dev&car&at=-2004.3,211.6,3,999`
- **134** sev 2 · in the air 0.22 s at 53 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=392.6,277.7,3,999`
- **135** sev 2 · in the air 0.22 s at 55 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=671.7,429.5,3,999`
- **136** sev 2 · in the air 0.27 s at 27 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2429.2,3171.8,3,999`
- **137** sev 2 · in the air 0.20 s at 46 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1723.2,-8.9,3,999`
- **138** sev 2 · in the air 0.23 s at 47 km/h · Route California, Moujahidine · `?dev&car&at=-2789.8,-19.6,3,999`
- **139** sev 2 · in the air 0.23 s at 41 km/h · (unnamed), Bni Makada · `?dev&car&at=-892.9,3853.5,3,999`
- **219** sev 1 · in the air 0.15 s at 57 km/h · Avenue Ludwig Van Beethoven, Moulay Ismaïl · `?dev&car&at=946.8,733.7,3,999`
- **220** sev 1 · in the air 0.17 s at 14 km/h · Rue Ibn Khozima, Moulay Ismaïl · `?dev&car&at=33.9,1094.6,3,999`
- **221** sev 1 · in the air 0.17 s at 31 km/h · (unnamed), Tanger el Balia · `?dev&car&at=4054.7,1599.8,3,999`

## bump (1)

- **4** sev 5 · vertical speed changed 9.6 m/s in a step · (unnamed), Bni Makada · `?dev&car&at=-902.1,3899.3,3,999` · [picture](shots/bump-4.jpg)

## jolt (25)

- **5** sev 5 · roll 30.9 rad/s at 25 km/h · (unnamed), Bni Makada · `?dev&car&at=-902,3899.5,3,999` · [picture](shots/jolt-5.jpg)
- **117** sev 3 · roll 3.4 rad/s at 40 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1638.7,2892.2,3,999` · [picture](shots/jolt-117.jpg)
- **173** sev 2 · roll 2.0 rad/s at 16 km/h · Rue Ibn Khozima, Moulay Ismaïl · `?dev&car&at=35.8,1095,3,999` · [picture](shots/jolt-173.jpg)
- **174** sev 2 · roll 1.7 rad/s at 36 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4242.1,1875.3,3,999` · [picture](shots/jolt-174.jpg)
- **175** sev 2 · roll 1.5 rad/s at 38 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4222.2,1878.3,3,999`
- **176** sev 2 · roll 1.6 rad/s at 48 km/h · La Corniche, Dar Barroud · `?dev&car&at=328,-912.3,3,999`
- **177** sev 2 · roll 1.9 rad/s at 48 km/h · Rue Al-Moujahidine, Marstarkhouch · `?dev&car&at=-2302.4,490,3,999`
- **178** sev 2 · roll 1.6 rad/s at 45 km/h · Route California, Moujahidine · `?dev&car&at=-2789.3,-20.1,3,999`
- **179** sev 2 · pitch 1.6 rad/s at 42 km/h · Rue Banafsay, Dradeb · `?dev&car&at=-2717.9,-218.8,3,999`
- **180** sev 2 · roll 1.6 rad/s at 32 km/h · (unnamed), Dradeb · `?dev&car&at=-2496.1,-687.7,3,999`
- **181** sev 2 · roll 2.1 rad/s at 2 km/h · Rue Al Jabal, Dradeb · `?dev&car&at=-2112.9,-806.9,3,999`
- **182** sev 2 · roll 1.8 rad/s at 22 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1808.2,184.1,3,999`
- **222** sev 1 · roll 1.5 rad/s at 54 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=672.2,429.7,3,999`
- **223** sev 1 · roll 1.5 rad/s at 13 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2950.7,3538.8,3,999`
- **224** sev 1 · roll 1.4 rad/s at 20 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2950.5,3547.2,3,999`
- **225** sev 1 · roll 1.5 rad/s at 27 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2507,3685.9,3,999`
- **226** sev 1 · roll 1.5 rad/s at 13 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2436.8,3182.9,3,999`
- **227** sev 1 · roll 1.5 rad/s at 36 km/h · (unnamed), Tanger el Balia · `?dev&car&at=4052,1595.3,3,999`
- **228** sev 1 · roll 1.5 rad/s at 32 km/h · (unnamed), Dradeb · `?dev&car&at=-2487.6,-687.4,3,999`
- **229** sev 1 · roll 1.4 rad/s at 23 km/h · Rue Al-Moujahidine, Marstarkhouch · `?dev&car&at=-2004.8,208.1,3,999`
- **230** sev 1 · roll 1.4 rad/s at 12 km/h · Rue Al-Moujahidine, Marstarkhouch · `?dev&car&at=-2004.1,212.1,3,999`
- **231** sev 1 · roll 1.5 rad/s at 33 km/h · (unnamed), Bni Makada · `?dev&car&at=-922.2,3828.3,3,999`
- **232** sev 1 · roll 1.4 rad/s at 38 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1687.9,2962.5,3,999`
- **233** sev 1 · pitch 1.4 rad/s at 37 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1723,3020.3,3,999`
- **234** sev 1 · roll 1.4 rad/s at 35 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1754.6,3083,3,999`

## stuck (32)

- **6** sev 5 · under 3 m in 6 s · Avenue Ludwig Van Beethoven, Moulay Ismaïl · `?dev&car&at=815.3,1005.6,3,999` · [picture](shots/stuck-6.jpg)
- **7** sev 5 · under 3 m in 6 s · Rue Sidi Bourqia, Marchan · `?dev&car&at=-436,-418.9,3,999` · [picture](shots/stuck-7.jpg)
- **8** sev 5 · under 3 m in 6 s · Rue de Seville, Marchan · `?dev&car&at=-587,-541.8,3,999` · [picture](shots/stuck-8.jpg)
- **9** sev 5 · under 3 m in 6 s · (unnamed), Marchan · `?dev&car&at=-542.8,-488.5,3,999` · [picture](shots/stuck-9.jpg)
- **10** sev 5 · under 3 m in 6 s · Rue de Seville, Marchan · `?dev&car&at=-575.7,-517.2,3,999`
- **11** sev 5 · under 3 m in 6 s · (unnamed), Tanger Free Zone · `?dev&car&at=-9282,6976.4,3,999`
- **12** sev 5 · under 3 m in 6 s · (unnamed), Tanger Free Zone · `?dev&car&at=-9898.8,7314.4,3,999`
- **13** sev 5 · under 3 m in 6 s · (unnamed), Tanger Free Zone · `?dev&car&at=-9664.4,7135.1,3,999`
- **14** sev 5 · under 3 m in 6 s · (unnamed), Charf-Mghogha · `?dev&car&at=2866.9,3579.8,3,999`
- **15** sev 5 · under 3 m in 6 s · (unnamed), Charf-Mghogha · `?dev&car&at=2706.9,3596.5,3,999`
- **16** sev 5 · under 3 m in 6 s · (unnamed), Charf-Mghogha · `?dev&car&at=2629.6,3558.2,3,999`
- **17** sev 5 · under 3 m in 6 s · (unnamed), Charf-Mghogha · `?dev&car&at=2587.1,3525.5,3,999`
- **18** sev 5 · under 3 m in 6 s · Route de Tétouan, Charf-Mghogha · `?dev&car&at=2487.5,3816.3,3,999`
- **19** sev 5 · under 3 m in 6 s · (unnamed), Charf-Mghogha · `?dev&car&at=2585.5,3660.2,3,999`
- **20** sev 5 · under 3 m in 6 s · (unnamed), Charf-Mghogha · `?dev&car&at=2458.4,3214.3,3,999`
- **21** sev 5 · under 3 m in 6 s · Rue Plage Kimado, Tanger el Balia · `?dev&car&at=4367.2,1879.3,3,999`
- **22** sev 5 · under 3 m in 6 s · Rue Plage Ain Addaib, Tanger el Balia · `?dev&car&at=4380.8,2047.9,3,999`
- **23** sev 5 · under 3 m in 6 s · Rue Plage Oualidia, Tanger el Balia · `?dev&car&at=4062.6,1380.2,3,999`
- **24** sev 5 · under 3 m in 6 s · Rue Plage Oualidia, Tanger el Balia · `?dev&car&at=4081.4,1402.2,3,999`
- **25** sev 5 · under 3 m in 6 s · (unnamed), Tanger el Balia · `?dev&car&at=4090.8,1496.1,3,999`
- **26** sev 5 · under 3 m in 6 s · Rue Plage Oualidia, Tanger el Balia · `?dev&car&at=4126,1440.5,3,999`
- **27** sev 5 · under 3 m in 6 s · (unnamed), Tanger el Balia · `?dev&car&at=4059.1,1599.9,3,999`
- **28** sev 5 · under 3 m in 6 s · (unnamed), Tanger el Balia · `?dev&car&at=4047.5,1590,3,999`
- **29** sev 5 · under 3 m in 6 s · (unnamed), Tanger el Balia · `?dev&car&at=4064.9,1687.1,3,999`
- **30** sev 5 · under 3 m in 6 s · Avenue Sidi Amar, Marstarkhouch · `?dev&car&at=-1532.6,93.5,3,999`
- **31** sev 5 · under 3 m in 6 s · Avenue Sidi Boukhari, Marstarkhouch · `?dev&car&at=-1542.1,-10.2,3,999`
- **32** sev 5 · under 3 m in 6 s · Rue Banafsay, Dradeb · `?dev&car&at=-2286.2,-613.5,3,999`
- **33** sev 5 · under 3 m in 6 s · Rue Al Jabal, Dradeb · `?dev&car&at=-2112.8,-806.8,3,999`
- **34** sev 5 · under 3 m in 6 s · Rue Martyre Ibn Hassan Belaid, Casabarata · `?dev&car&at=-1290.1,2484.1,3,999`
- **35** sev 5 · under 3 m in 6 s · Rue Valence, Casabarata · `?dev&car&at=-1078.4,2463,3,999`
- **36** sev 5 · under 3 m in 6 s · Rue Valence, Casabarata · `?dev&car&at=-1233.5,2448.2,3,999`
- **37** sev 5 · under 3 m in 6 s · Rue 66, Beni Ouriaghel · `?dev&car&at=-1984.2,3880.9,3,999`

## wheelOff (124)

- **38** sev 5 · up to 4 wheel(s) off 0.55 s at 38 km/h · Rue Prince My Abdellah, Boulevard Pasteur · `?dev&car&at=168.2,178,3,999` · [picture](shots/wheelOff-38.jpg)
- **39** sev 5 · up to 4 wheel(s) off 0.52 s at 54 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=370.8,256.9,3,999` · [picture](shots/wheelOff-39.jpg)
- **40** sev 5 · up to 4 wheel(s) off 0.50 s at 53 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=394.1,279,3,999` · [picture](shots/wheelOff-40.jpg)
- **41** sev 5 · up to 4 wheel(s) off 0.52 s at 53 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=438.8,313.4,3,999` · [picture](shots/wheelOff-41.jpg)
- **42** sev 5 · up to 4 wheel(s) off 0.45 s at 56 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=591.5,394.1,3,999`
- **43** sev 5 · up to 4 wheel(s) off 0.47 s at 56 km/h · Avenue Ludwig Van Beethoven, Moulay Ismaïl · `?dev&car&at=945.9,735.6,3,999`
- **44** sev 5 · up to 4 wheel(s) off 0.50 s at 20 km/h · Place Oued El Makhazine, Moulay Ismaïl · `?dev&car&at=-235.8,964.3,3,999`
- **45** sev 5 · up to 4 wheel(s) off 0.52 s at 54 km/h · Boulevard Moulay Rachid, Route de Rabat · `?dev&car&at=-5122.6,4367.6,3,999`
- **46** sev 5 · up to 2 wheel(s) off 0.53 s at 36 km/h · Av.Moulay Rachid, Boukhalef · `?dev&car&at=-5999.7,4832.9,3,999`
- **47** sev 5 · up to 4 wheel(s) off 0.50 s at 52 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7172.3,3668.5,3,999`
- **48** sev 5 · up to 3 wheel(s) off 0.57 s at 39 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7446.9,3590.9,3,999`
- **49** sev 5 · up to 2 wheel(s) off 0.62 s at 28 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2810.3,3539.9,3,999`
- **50** sev 5 · up to 4 wheel(s) off 0.70 s at 36 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2540.2,3649.2,3,999`
- **51** sev 5 · up to 2 wheel(s) off 1.27 s at 24 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2572.4,3696.9,3,999`
- **52** sev 5 · up to 1 wheel(s) off 1.90 s at 13 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2577.9,3680.9,3,999`
- **53** sev 5 · up to 2 wheel(s) off 0.50 s at 27 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2507.6,3682.1,3,999`
- **54** sev 5 · up to 1 wheel(s) off 0.60 s at 18 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2556.6,3406.7,3,999`
- **55** sev 5 · up to 4 wheel(s) off 0.98 s at 14 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2435.6,3180.4,3,999`
- **56** sev 5 · up to 4 wheel(s) off 1.82 s at 28 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2423.4,3164.6,3,999`
- **57** sev 5 · up to 4 wheel(s) off 0.77 s at 36 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4240.3,1875.5,3,999`
- **58** sev 5 · up to 4 wheel(s) off 0.60 s at 38 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4219.8,1878.7,3,999`
- **59** sev 5 · up to 4 wheel(s) off 0.52 s at 34 km/h · (unnamed), Tanger el Balia · `?dev&car&at=4161.3,1645.7,3,999`
- **60** sev 5 · up to 3 wheel(s) off 0.58 s at 37 km/h · (unnamed), Tanger el Balia · `?dev&car&at=4049.2,1487.5,3,999`
- **61** sev 5 · up to 4 wheel(s) off 1.18 s at 31 km/h · (unnamed), Tanger el Balia · `?dev&car&at=4055.2,1600.5,3,999`
- **62** sev 5 · up to 4 wheel(s) off 0.58 s at 41 km/h · Rue Al Jabal, Dradeb · `?dev&car&at=-2144.8,-978.7,3,999`
- **63** sev 5 · up to 3 wheel(s) off 0.50 s at 48 km/h · La Corniche, Dar Barroud · `?dev&car&at=335,-910.8,3,999`
- **64** sev 5 · up to 4 wheel(s) off 0.58 s at 44 km/h · La Corniche, Dar Barroud · `?dev&car&at=320.3,-913.3,3,999`
- **65** sev 5 · up to 2 wheel(s) off 0.45 s at 47 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1729.6,-12.4,3,999`
- **66** sev 5 · up to 2 wheel(s) off 1.73 s at 30 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1703.1,2.3,3,999`
- **67** sev 5 · up to 3 wheel(s) off 0.47 s at 52 km/h · (unnamed), Mesnana Golf · `?dev&car&at=-4267.3,1171.9,3,999`
- **68** sev 5 · up to 4 wheel(s) off 0.77 s at 24 km/h · Route California, Moujahidine · `?dev&car&at=-2780.3,-27.1,3,999`
- **69** sev 5 · up to 4 wheel(s) off 0.60 s at 42 km/h · Rue Banafsay, Moujahidine · `?dev&car&at=-2771.7,-62,3,999`
- **70** sev 5 · up to 1 wheel(s) off 0.78 s at 13 km/h · Avenue Azrou, Dradeb · `?dev&car&at=-2225.7,-755.2,3,999`
- **71** sev 5 · up to 3 wheel(s) off 0.75 s at 23 km/h · (unnamed), Dradeb · `?dev&car&at=-2282.6,-802.4,3,999`
- **72** sev 5 · up to 3 wheel(s) off 1.28 s at 24 km/h · (unnamed), Dradeb · `?dev&car&at=-2297.7,-811.5,3,999`
- **73** sev 5 · up to 2 wheel(s) off 2.80 s at 21 km/h · (unnamed), Dradeb · `?dev&car&at=-2328.5,-819.6,3,999`
- **74** sev 5 · up to 4 wheel(s) off 1.13 s at 23 km/h · (unnamed), Dradeb · `?dev&car&at=-2478.7,-855.9,3,999`
- **75** sev 5 · up to 2 wheel(s) off 0.68 s at 25 km/h · (unnamed), Dradeb · `?dev&car&at=-2492.2,-862.7,3,999`
- **76** sev 5 · up to 2 wheel(s) off 0.78 s at 29 km/h · (unnamed), Dradeb · `?dev&car&at=-2527.9,-870.3,3,999`
- **77** sev 5 · up to 2 wheel(s) off 0.87 s at 30 km/h · (unnamed), Sidi Amar · `?dev&car&at=-2599.4,-867.8,3,999`
- **78** sev 5 · up to 2 wheel(s) off 0.72 s at 31 km/h · (unnamed), Sidi Amar · `?dev&car&at=-2613.5,-864.5,3,999`
- **79** sev 5 · up to 1 wheel(s) off 0.53 s at 32 km/h · (unnamed), Sidi Amar · `?dev&car&at=-2731.5,-710.7,3,999`
- **80** sev 5 · up to 4 wheel(s) off 0.77 s at 32 km/h · (unnamed), Dradeb · `?dev&car&at=-2493.9,-687.7,3,999`
- **81** sev 5 · up to 4 wheel(s) off 0.67 s at 32 km/h · (unnamed), Dradeb · `?dev&car&at=-2485.4,-687.2,3,999`
- **82** sev 5 · up to 2 wheel(s) off 1.72 s at 31 km/h · Rue Banafsay, Dradeb · `?dev&car&at=-2741.3,-245.2,3,999`
- **83** sev 5 · up to 3 wheel(s) off 0.48 s at 50 km/h · Route California, Moujahidine · `?dev&car&at=-2747.2,-10.6,3,999`
- **84** sev 5 · up to 4 wheel(s) off 0.55 s at 50 km/h · Route California, Marstarkhouch · `?dev&car&at=-2104,24.1,3,999`
- **85** sev 5 · up to 2 wheel(s) off 0.55 s at 39 km/h · Route California, Marstarkhouch · `?dev&car&at=-2049.1,42.2,3,999`
- **86** sev 5 · up to 2 wheel(s) off 0.52 s at 36 km/h · Route California, Marstarkhouch · `?dev&car&at=-1998.3,171.3,3,999`
- **87** sev 5 · up to 3 wheel(s) off 0.53 s at 34 km/h · Avenue Sidi Boukhari, Dradeb · `?dev&car&at=-1728.7,-230.1,3,999`
- **88** sev 5 · up to 4 wheel(s) off 0.47 s at 47 km/h · (unnamed), Bni Makada · `?dev&car&at=-832,3338.4,3,999`
- **89** sev 5 · up to 2 wheel(s) off 3.45 s at 44 km/h · (unnamed), Bni Makada · `?dev&car&at=-843.5,3709.3,3,999`
- **90** sev 5 · up to 4 wheel(s) off 0.68 s at 39 km/h · (unnamed), Bni Makada · `?dev&car&at=-893.8,3855.1,3,999`
- **91** sev 5 · up to 2 wheel(s) off 2.23 s at 28 km/h · (unnamed), Bni Makada · `?dev&car&at=-905.6,3835.6,3,999`
- **92** sev 5 · up to 2 wheel(s) off 0.55 s at 16 km/h · (unnamed), Bni Makada · `?dev&car&at=-930.1,3823.9,3,999`
- **93** sev 5 · up to 4 wheel(s) off 0.55 s at 47 km/h · (unnamed), Bni Makada · `?dev&car&at=-1004.8,3793.8,3,999`
- **94** sev 5 · up to 2 wheel(s) off 0.45 s at 21 km/h · Rue Martyre Belacen Boyaway, Beni Ouriaghel · `?dev&car&at=-1493.4,2529,3,999`
- **95** sev 5 · up to 3 wheel(s) off 1.88 s at 31 km/h · Rue 1, Beni Ouriaghel · `?dev&car&at=-1497,2573.8,3,999`
- **96** sev 5 · up to 2 wheel(s) off 0.87 s at 34 km/h · Rue Martyre Belacen Boyaway, Beni Ouriaghel · `?dev&car&at=-1496.7,2582.1,3,999`
- **97** sev 5 · up to 2 wheel(s) off 0.72 s at 41 km/h · Rue 10, Beni Ouriaghel · `?dev&car&at=-1643.8,2899,3,999`
- **98** sev 5 · up to 4 wheel(s) off 0.77 s at 38 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1688.7,2964,3,999`
- **99** sev 5 · up to 3 wheel(s) off 0.73 s at 32 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1756.2,3085.7,3,999`
- **100** sev 4 · up to 2 wheel(s) off 0.40 s at 50 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=303.8,189.2,3,999`
- **101** sev 4 · up to 1 wheel(s) off 0.35 s at 56 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=662.6,425.4,3,999`
- **102** sev 4 · up to 2 wheel(s) off 0.40 s at 56 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=722.2,450.7,3,999`
- **103** sev 4 · up to 3 wheel(s) off 0.43 s at 55 km/h · Boulevard Moulay Rachid, Boukhalef · `?dev&car&at=-5473.5,4599.9,3,999`
- **104** sev 4 · up to 2 wheel(s) off 0.40 s at 11 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2938.6,3539.3,3,999`
- **105** sev 4 · up to 3 wheel(s) off 0.38 s at 54 km/h · Rue 8, Tanger el Balia · `?dev&car&at=3630.4,914.9,3,999`
- **106** sev 4 · up to 1 wheel(s) off 0.40 s at 34 km/h · Rue Plage Badisse, Tanger el Balia · `?dev&car&at=4332.3,1535.9,3,999`
- **107** sev 4 · up to 2 wheel(s) off 0.42 s at 45 km/h · Rue Al-Moujahidine, Marstarkhouch · `?dev&car&at=-2304.7,526.5,3,999`
- **108** sev 4 · up to 3 wheel(s) off 0.42 s at 52 km/h · (unnamed), Mesnana Golf · `?dev&car&at=-4268.8,1128.6,3,999`
- **109** sev 4 · up to 4 wheel(s) off 0.40 s at 34 km/h · Rue Banafsay, Dradeb · `?dev&car&at=-2714.3,-221.9,3,999`
- **110** sev 4 · up to 1 wheel(s) off 0.37 s at 35 km/h · (unnamed), Sidi Amar · `?dev&car&at=-2715.7,-700.5,3,999`
- **111** sev 4 · up to 2 wheel(s) off 0.38 s at 17 km/h · Rue Banafsay, Dradeb · `?dev&car&at=-2145.3,-724.2,3,999`
- **112** sev 4 · up to 1 wheel(s) off 0.35 s at 14 km/h · Rue Yasmine, Moujahidine · `?dev&car&at=-2795.4,-53.1,3,999`
- **120** sev 3 · up to 1 wheel(s) off 0.28 s at 30 km/h · Place de la Ligue Arabe, Moulay Ismaïl · `?dev&car&at=743.7,1154.3,3,999`
- **121** sev 3 · up to 1 wheel(s) off 0.27 s at 14 km/h · (unnamed), Tanger Free Zone · `?dev&car&at=-8705.7,6779.5,3,999`
- **122** sev 3 · up to 2 wheel(s) off 0.28 s at 52 km/h · Rue Plage Mahtaba, Tanger el Balia · `?dev&car&at=3934.1,1010,3,999`
- **123** sev 3 · up to 1 wheel(s) off 0.30 s at 11 km/h · Rue 1, Tanger el Balia · `?dev&car&at=3619.5,1485.7,3,999`
- **124** sev 3 · up to 1 wheel(s) off 0.27 s at 50 km/h · La Corniche, Kasbah · `?dev&car&at=-343,-1151.8,3,999`
- **125** sev 3 · up to 2 wheel(s) off 0.33 s at 37 km/h · Route California, Marstarkhouch · `?dev&car&at=-1823.5,205.3,3,999`
- **126** sev 3 · up to 2 wheel(s) off 0.28 s at 32 km/h · Route California, Marstarkhouch · `?dev&car&at=-1987.2,204.1,3,999`
- **127** sev 3 · up to 2 wheel(s) off 0.30 s at 41 km/h · (unnamed), Mesnana Golf · `?dev&car&at=-4174.6,923,3,999`
- **128** sev 3 · up to 2 wheel(s) off 0.28 s at 47 km/h · Route California, Moujahidine · `?dev&car&at=-2802.1,-5.7,3,999`
- **129** sev 3 · up to 2 wheel(s) off 0.27 s at 30 km/h · (unnamed), Dradeb · `?dev&car&at=-2638.4,-657.5,3,999`
- **130** sev 3 · up to 1 wheel(s) off 0.30 s at 30 km/h · Rue Banafsay, Dradeb · `?dev&car&at=-2157.8,-762.6,3,999`
- **131** sev 3 · up to 1 wheel(s) off 0.33 s at 15 km/h · Route California, Marstarkhouch · `?dev&car&at=-1796.8,193.2,3,999`
- **132** sev 3 · up to 1 wheel(s) off 0.30 s at 32 km/h · (unnamed), Bni Makada · `?dev&car&at=-835.2,3307.3,3,999`
- **133** sev 3 · up to 2 wheel(s) off 0.32 s at 35 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1724.2,3022.4,3,999`
- **184** sev 2 · up to 2 wheel(s) off 0.20 s at 54 km/h · Boulevard Pasteur, Boulevard Pasteur · `?dev&car&at=173.2,65.6,3,999`
- **185** sev 2 · up to 1 wheel(s) off 0.17 s at 48 km/h · Boulevard Pasteur, Boulevard Pasteur · `?dev&car&at=277.7,126.3,3,999`
- **186** sev 2 · up to 1 wheel(s) off 0.17 s at 19 km/h · Rondpoint Nejma, Moulay Ismaïl · `?dev&car&at=999.1,589.3,3,999`
- **187** sev 2 · up to 2 wheel(s) off 0.25 s at 32 km/h · Place de la Ligue Arabe, Moulay Ismaïl · `?dev&car&at=716.5,1240.2,3,999`
- **188** sev 2 · up to 2 wheel(s) off 0.25 s at 18 km/h · Rue Ibn Khozima, Moulay Ismaïl · `?dev&car&at=36.2,1095.1,3,999`
- **189** sev 2 · up to 2 wheel(s) off 0.17 s at 37 km/h · Avenue Sidi Mohamed Ben Abdellah, Moulay Ismaïl · `?dev&car&at=-251.6,957.9,3,999`
- **190** sev 2 · up to 1 wheel(s) off 0.17 s at 26 km/h · Boulevard Angleterre, Iberia · `?dev&car&at=-710.5,392.1,3,999`
- **191** sev 2 · up to 2 wheel(s) off 0.23 s at 36 km/h · Rue d'Angleterre, Boulevard Pasteur · `?dev&car&at=-271.9,-261.5,3,999`
- **192** sev 2 · up to 1 wheel(s) off 0.22 s at 28 km/h · Rue d'Angleterre, Boulevard Pasteur · `?dev&car&at=-261.4,-270.5,3,999`
- **193** sev 2 · up to 2 wheel(s) off 0.17 s at 22 km/h · (unnamed), Tanger Free Zone · `?dev&car&at=-9388.3,7471.6,3,999`
- **194** sev 2 · up to 2 wheel(s) off 0.18 s at 18 km/h · (unnamed), Tanger Free Zone · `?dev&car&at=-8958.8,7196.7,3,999`
- **195** sev 2 · up to 1 wheel(s) off 0.18 s at 14 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-6723.4,3888.4,3,999`
- **196** sev 2 · up to 1 wheel(s) off 0.20 s at 35 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7306.9,3649.7,3,999`
- **197** sev 2 · up to 1 wheel(s) off 0.18 s at 31 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2895.5,3578.8,3,999`
- **198** sev 2 · up to 1 wheel(s) off 0.17 s at 33 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2555.1,3627,3,999`
- **199** sev 2 · up to 1 wheel(s) off 0.22 s at 33 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2529,3663.5,3,999`
- **200** sev 2 · up to 2 wheel(s) off 0.18 s at 32 km/h · Rue Plage Kozah, Malabata · `?dev&car&at=3331.3,886.9,3,999`
- **201** sev 2 · up to 1 wheel(s) off 0.17 s at 39 km/h · (unnamed), Tanger el Balia · `?dev&car&at=4262,1778.3,3,999`
- **202** sev 2 · up to 2 wheel(s) off 0.17 s at 41 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4268.7,1871.2,3,999`
- **203** sev 2 · up to 1 wheel(s) off 0.23 s at 25 km/h · Rue 17, Tanger el Balia · `?dev&car&at=4195.8,1883.2,3,999`
- **204** sev 2 · up to 2 wheel(s) off 0.23 s at 30 km/h · Rue 1, Tanger el Balia · `?dev&car&at=3635.1,1500.4,3,999`
- **205** sev 2 · up to 1 wheel(s) off 0.23 s at 28 km/h · Rue Al Jabal, Sidi Amar · `?dev&car&at=-2477.9,-1495.7,3,999`
- **206** sev 2 · up to 1 wheel(s) off 0.17 s at 33 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1546.3,40.3,3,999`
- **207** sev 2 · up to 1 wheel(s) off 0.17 s at 41 km/h · (unnamed), Mesnana Golf · `?dev&car&at=-4152.1,904.1,3,999`
- **208** sev 2 · up to 2 wheel(s) off 0.25 s at 18 km/h · (unnamed), Dradeb · `?dev&car&at=-2648.5,-656.3,3,999`
- **209** sev 2 · up to 1 wheel(s) off 0.20 s at 26 km/h · (unnamed), Dradeb · `?dev&car&at=-2592.8,-683.4,3,999`
- **210** sev 2 · up to 1 wheel(s) off 0.18 s at 18 km/h · Rue Banafsay, Moujahidine · `?dev&car&at=-2784.3,-59.4,3,999`
- **211** sev 2 · up to 2 wheel(s) off 0.20 s at 18 km/h · Route California, Marstarkhouch · `?dev&car&at=-1821.5,217,3,999`
- **212** sev 2 · up to 1 wheel(s) off 0.20 s at 25 km/h · Casa Blanca, Iberia · `?dev&car&at=-1244.7,171,3,999`
- **213** sev 2 · up to 1 wheel(s) off 0.23 s at 20 km/h · Avenue Hafid Ibn Hajar, Dradeb · `?dev&car&at=-1777.6,-335.5,3,999`
- **214** sev 2 · up to 1 wheel(s) off 0.23 s at 24 km/h · Avenue Hafid Ibn Hajar, Dradeb · `?dev&car&at=-1764.7,-404.2,3,999`
- **215** sev 2 · up to 2 wheel(s) off 0.22 s at 12 km/h · (unnamed), Bni Makada · `?dev&car&at=-910.4,3882.5,3,999`
- **216** sev 2 · up to 1 wheel(s) off 0.18 s at 32 km/h · Rue Indonésie, Beni Ouriaghel · `?dev&car&at=-1578.7,3348.3,3,999`
- **217** sev 2 · up to 1 wheel(s) off 0.18 s at 56 km/h · Rue Martyre El Alami Taghzouti, Beni Ouriaghel · `?dev&car&at=-1151.1,2629.9,3,999`
- **218** sev 2 · up to 1 wheel(s) off 0.22 s at 37 km/h · Rue Martyre El Alami Taghzouti, Casabarata · `?dev&car&at=-983.7,2423.3,3,999`

## hitWall (5)

- **115** sev 3 · a building hit 3.6 m from the street line · (unnamed), Tanger el Balia · `?dev&car&at=4047.5,1590.5,3,999` · [picture](shots/hitWall-115.jpg)
- **116** sev 3 · a building hit 5.0 m from the street line · Rue Yasmine, Dradeb · `?dev&car&at=-2824.4,-367.6,3,999` · [picture](shots/hitWall-116.jpg)
- **170** sev 2 · a building hit 6.9 m from the street line · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-5744.2,4678.3,3,999` · [picture](shots/hitWall-170.jpg)
- **171** sev 2 · a building hit 2.4 m from the street line · (unnamed), Charf-Mghogha · `?dev&car&at=2584.5,3661.9,3,999` · [picture](shots/hitWall-171.jpg)
- **172** sev 2 · a building hit 2.3 m from the street line · (unnamed), Tanger el Balia · `?dev&car&at=4082.9,1529.9,3,999`

## lost (2)

- **118** sev 3 · the car ended 15 m from the street line · (unnamed), Marchan · `?dev&car&at=-559.4,-503.7,3,999` · [picture](shots/lost-118.jpg)
- **119** sev 3 · the car ended 15 m from the street line · Rue Martyre Ibn Hassan Belaid, Casabarata · `?dev&car&at=-1226,2474.2,3,999` · [picture](shots/lost-119.jpg)

## deadEnd (30)

- **140** sev 2 · no way on for a car · Avenue Ludwig Van Beethoven, Moulay Ismaïl · `?dev&car&at=757.8,1142.5,3,999` · [picture](shots/deadEnd-140.jpg)
- **141** sev 2 · no way on for a car · Rue Sidi Bourqia, Marchan · `?dev&car&at=-448.3,-441.4,3,999` · [picture](shots/deadEnd-141.jpg)
- **142** sev 2 · no way on for a car · Rue de Seville, Marchan · `?dev&car&at=-578.9,-519.6,3,999` · [picture](shots/deadEnd-142.jpg)
- **143** sev 2 · no way on for a car · Rue de Seville, Marchan · `?dev&car&at=-567.2,-485,3,999` · [picture](shots/deadEnd-143.jpg)
- **144** sev 2 · no way on for a car · (unnamed), Tanger Free Zone · `?dev&car&at=-9280.8,6956,3,999`
- **145** sev 2 · no way on for a car · (unnamed), Tanger Free Zone · `?dev&car&at=-10129,7218.1,3,999`
- **146** sev 2 · no way on for a car · (unnamed), Tanger Free Zone · `?dev&car&at=-10103.1,7312.1,3,999`
- **147** sev 2 · no way on for a car · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7526.5,3498.4,3,999`
- **148** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2701,3572.9,3,999`
- **149** sev 2 · no way on for a car · Route de Tétouan, Charf-Mghogha · `?dev&car&at=2493.9,3797.4,3,999`
- **150** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2575.2,3682.5,3,999`
- **151** sev 2 · no way on for a car · (unnamed), Tanger el Balia · `?dev&car&at=4596.3,1331.5,3,999`
- **152** sev 2 · no way on for a car · (unnamed), Tanger el Balia · `?dev&car&at=4597.3,1280.9,3,999`
- **153** sev 2 · no way on for a car · (unnamed), Tanger el Balia · `?dev&car&at=4288.1,1943,3,999`
- **154** sev 2 · no way on for a car · Rue Plage Kimado, Tanger el Balia · `?dev&car&at=4351.8,1889.7,3,999`
- **155** sev 2 · no way on for a car · Rue Plage Ain Addaib, Tanger el Balia · `?dev&car&at=4368.3,2030.8,3,999`
- **156** sev 2 · no way on for a car · Rue Plage Oualidia, Tanger el Balia · `?dev&car&at=4055.9,1399.6,3,999`
- **157** sev 2 · no way on for a car · Rue Plage Oualidia, Tanger el Balia · `?dev&car&at=4077.1,1421.9,3,999`
- **158** sev 2 · no way on for a car · Rue Plage Oualidia, Tanger el Balia · `?dev&car&at=4120.6,1460.6,3,999`
- **159** sev 2 · no way on for a car · (unnamed), Tanger el Balia · `?dev&car&at=4048.7,1676.6,3,999`
- **160** sev 2 · no way on for a car · Avenue Sidi Amar, Marstarkhouch · `?dev&car&at=-1544.6,77.3,3,999`
- **161** sev 2 · no way on for a car · Avenue Sidi Boukhari, Marstarkhouch · `?dev&car&at=-1539.7,10.9,3,999`
- **162** sev 2 · no way on for a car · Rue Jamaa Mokraa, Sidi Amar · `?dev&car&at=-2796.9,-844.1,3,999`
- **163** sev 2 · no way on for a car · Avenue Azrou, Dradeb · `?dev&car&at=-2292,-618.7,3,999`
- **164** sev 2 · no way on for a car · Rue Al Jabal, Dradeb · `?dev&car&at=-2117.7,-789.3,3,999`
- **165** sev 2 · no way on for a car · Rue Yasmine, Dradeb · `?dev&car&at=-2822.3,-373.4,3,999`
- **166** sev 2 · no way on for a car · (unnamed), Bni Makada · `?dev&car&at=-921.3,3900.3,3,999`
- **167** sev 2 · no way on for a car · Avenue Moulay Abdelaziz, Casabarata · `?dev&car&at=-917.9,2374.1,3,999`
- **168** sev 2 · no way on for a car · Rue 7, Casabarata · `?dev&car&at=-1081.3,2476.6,3,999`
- **169** sev 2 · no way on for a car · Rue Valence, Casabarata · `?dev&car&at=-1227.5,2468.2,3,999`

## offAsphalt (1)

- **183** sev 2 · 0.9 s off the drawn asphalt on the street line · Boulevard Moulay Rachid, Route de Rabat · `?dev&car&at=-4429.5,3808.8,3,999` · [picture](shots/offAsphalt-183.jpg)
