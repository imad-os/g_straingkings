# City bot: drive report

Run 2026-12-01 11:27 UTC, 37.2 min: 98.8 km driven in 219 game minutes, 852 of 15815 drivable streets (1035 km of street), 108 times put back (stuck 19, deadEnd 89, lost 0); starts: Boulevard Pasteur, Tanger Free Zone, Route de Rabat, Charf-Mghogha, Sidi Amar, Bni Makada.

Traffic and people were off (the street surface and the walls only). Each type is counted once per 30 m.

![map](map.png)

| Type | Count | What |
|---|---:|---|
| wheelOff | 72 | A wheel off the ground over 0.15 s, the wheel nearly straight (not a corner) |
| airborne | 8 | All four wheels off the ground |
| jolt | 17 | The body pitching or rolling faster than 1.4 rad/s (a step or a kink in the surface) |
| bump | 0 | The vertical speed changing over 3 m/s in a step (a knock from below) |
| hitWall | 4 | A building hit while on the street’s line |
| stopNothing | 0 | Over 4 m/s lost in 0.3 s, no brake, nothing hit |
| offAsphalt | 2 | Off the drawn asphalt over 0.6 s on the street’s line |
| stuck | 4 | Under 3 m in 6 s on the street’s asphalt (what holds it in the text; put back further on) |
| botOff | 15 | Stopped off the street’s line: the bot’s own miss (not counted as the city’s) |
| deadEnd | 47 | A street end with no way on for a car |
| lost | 0 | The car ended far from the street’s line (put back) |

## By district

| District | Findings |
|---|---|
| Charf-Mghogha | wheelOff 10, offAsphalt 1, deadEnd 12, jolt 5, airborne 3, botOff 4 |
| Boukhalef | stuck 1, wheelOff 11, deadEnd 8, jolt 1 |
| Beni Ouriaghel | wheelOff 12, deadEnd 2, jolt 2, airborne 1 |
| Marchan | deadEnd 8, hitWall 2, wheelOff 1, botOff 4 |
| Parc Marchan | stuck 3, wheelOff 3, deadEnd 2, hitWall 2, botOff 1 |
| Bni Makada | wheelOff 8, deadEnd 1, jolt 2 |
| Route de Rabat | wheelOff 3, offAsphalt 1, deadEnd 4, botOff 1 |
| Moulay Ismaïl | wheelOff 3, deadEnd 3, botOff 1 |
| Dradeb | wheelOff 4, deadEnd 1, airborne 1 |
| Jirari | wheelOff 3, airborne 2, jolt 1 |
| Casabarata | wheelOff 1, deadEnd 3, botOff 1, jolt 1 |
| Iberia | wheelOff 2, deadEnd 1, jolt 2 |
| Marstarkhouch | wheelOff 2, deadEnd 2, jolt 1 |
| Dar Barroud | wheelOff 2, airborne 1, jolt 1 |
| Boulevard Pasteur | wheelOff 2, jolt 1 |
| Kasbah | wheelOff 2 |
| Bni Idder | wheelOff 2 |
| Sidi Amar | wheelOff 1 |
| Tanger Free Zone | botOff 1 |
| Jnan Kaptan | botOff 1 |
| Oued Aherdan | botOff 1 |

## stuck (4)

- **1** sev 5 · under 3 m in 6 s on the street: nothing found · (unnamed), Boukhalef · `?dev&car&at=-7391.1,3422.5,3,999` · [picture](shots/stuck-1.jpg)
- **2** sev 5 · under 3 m in 6 s on the street: nothing found · (unnamed), Parc Marchan · `?dev&car&at=-646.2,-1092.5,3,999` · [picture](shots/stuck-2.jpg)
- **3** sev 5 · under 3 m in 6 s on the street: nothing found · (unnamed), Parc Marchan · `?dev&car&at=-649.4,-1066,3,999` · [picture](shots/stuck-3.jpg)
- **4** sev 5 · under 3 m in 6 s on the street: a building ahead · Rue Shakespeare, Parc Marchan · `?dev&car&at=-1187.6,-1172.2,3,999` · [picture](shots/stuck-4.jpg)

## wheelOff (72)

- **5** sev 5 · up to 4 wheel(s) off 0.68 s at 51 km/h · Avenue Moussa Bnou Noussair, Boulevard Pasteur · `?dev&car&at=283.9,144.5,3,999` · [picture](shots/wheelOff-5.jpg)
- **6** sev 5 · up to 4 wheel(s) off 0.45 s at 54 km/h · Boulevard Mohamed V, Boulevard Pasteur · `?dev&car&at=349.7,234.1,3,999` · [picture](shots/wheelOff-6.jpg)
- **7** sev 5 · up to 4 wheel(s) off 0.50 s at 52 km/h · Rue Imam Mouslim, Iberia · `?dev&car&at=-1182.7,-512.4,3,999` · [picture](shots/wheelOff-7.jpg)
- **8** sev 5 · up to 4 wheel(s) off 0.52 s at 52 km/h · Rue Imam Mouslim, Iberia · `?dev&car&at=-1231.5,-527.1,3,999` · [picture](shots/wheelOff-8.jpg)
- **9** sev 5 · up to 4 wheel(s) off 0.45 s at 55 km/h · Rue Imam Mouslim, Dradeb · `?dev&car&at=-1551,-541.6,3,999`
- **10** sev 5 · up to 3 wheel(s) off 0.48 s at 54 km/h · Rue Imam Mouslim, Dradeb · `?dev&car&at=-1562.3,-542.4,3,999`
- **11** sev 5 · up to 3 wheel(s) off 0.57 s at 47 km/h · La Corniche, Dar Barroud · `?dev&car&at=334.5,-910.8,3,999`
- **12** sev 5 · up to 3 wheel(s) off 0.52 s at 44 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1721.9,-8.4,3,999`
- **13** sev 5 · up to 4 wheel(s) off 0.55 s at 52 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7172.9,3668.5,3,999`
- **14** sev 5 · up to 3 wheel(s) off 0.70 s at 34 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7444,3595.3,3,999`
- **15** sev 5 · up to 2 wheel(s) off 0.72 s at 12 km/h · (unnamed), Boukhalef · `?dev&car&at=-7399.9,3443.9,3,999`
- **16** sev 5 · up to 2 wheel(s) off 0.88 s at 29 km/h · (unnamed), Boukhalef · `?dev&car&at=-7240.6,3506.1,3,999`
- **17** sev 5 · up to 2 wheel(s) off 3.37 s at 11 km/h · (unnamed), Boukhalef · `?dev&car&at=-7238.2,3476.6,3,999`
- **18** sev 5 · up to 2 wheel(s) off 2.83 s at 26 km/h · (unnamed), Boukhalef · `?dev&car&at=-7229.1,3442.5,3,999`
- **19** sev 5 · up to 3 wheel(s) off 1.13 s at 37 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=3046.1,3609.5,3,999`
- **20** sev 5 · up to 4 wheel(s) off 1.42 s at 17 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2853.4,3811.4,3,999`
- **21** sev 5 · up to 1 wheel(s) off 0.87 s at 24 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=3070.9,3858.4,3,999`
- **22** sev 5 · up to 2 wheel(s) off 0.55 s at 33 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=3075.4,3829.4,3,999`
- **23** sev 5 · up to 4 wheel(s) off 0.77 s at 47 km/h · Route de Tétouan, Jirari · `?dev&car&at=1574.8,2243.2,3,999`
- **24** sev 5 · up to 2 wheel(s) off 1.02 s at 21 km/h · (unnamed), Sidi Amar · `?dev&car&at=-2961.5,-1502.2,3,999`
- **25** sev 5 · up to 2 wheel(s) off 0.53 s at 34 km/h · Avenue des U.S.A, Dradeb · `?dev&car&at=-1487.2,-1088.4,3,999`
- **26** sev 5 · up to 3 wheel(s) off 6.72 s at 19 km/h · (unnamed), Parc Marchan · `?dev&car&at=-649.1,-1082.9,3,999`
- **27** sev 5 · up to 2 wheel(s) off 2.32 s at 19 km/h · (unnamed), Parc Marchan · `?dev&car&at=-648.6,-1027.1,3,999`
- **28** sev 5 · up to 1 wheel(s) off 2.33 s at 28 km/h · (unnamed), Bni Makada · `?dev&car&at=-905.2,3835.7,3,999`
- **29** sev 5 · up to 2 wheel(s) off 0.57 s at 19 km/h · (unnamed), Bni Makada · `?dev&car&at=-930,3824.2,3,999`
- **30** sev 5 · up to 4 wheel(s) off 0.53 s at 48 km/h · (unnamed), Bni Makada · `?dev&car&at=-1004.7,3793.9,3,999`
- **31** sev 5 · up to 2 wheel(s) off 0.58 s at 37 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1714.9,3006.7,3,999`
- **32** sev 5 · up to 4 wheel(s) off 0.45 s at 33 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1800.4,3166.7,3,999`
- **33** sev 5 · up to 4 wheel(s) off 0.53 s at 40 km/h · Rue Indonésie, Bni Makada · `?dev&car&at=-847.1,3269.5,3,999`
- **34** sev 5 · up to 3 wheel(s) off 0.50 s at 51 km/h · Avenue de la Justice, Beni Ouriaghel · `?dev&car&at=-2066.7,3142.2,3,999`
- **35** sev 5 · up to 4 wheel(s) off 0.45 s at 53 km/h · Rue des Pins, Beni Ouriaghel · `?dev&car&at=-2996.3,3187.5,3,999`
- **37** sev 4 · up to 2 wheel(s) off 0.40 s at 51 km/h · La Corniche, Kasbah · `?dev&car&at=67.2,-1008.8,3,999`
- **38** sev 4 · up to 2 wheel(s) off 0.35 s at 56 km/h · Boulevard Moulay Rachid, Route de Rabat · `?dev&car&at=-5013,4267.7,3,999`
- **39** sev 4 · up to 2 wheel(s) off 0.35 s at 55 km/h · Boulevard Moulay Rachid, Route de Rabat · `?dev&car&at=-5120.6,4366,3,999`
- **40** sev 4 · up to 1 wheel(s) off 0.40 s at 16 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2782,3600.4,3,999`
- **41** sev 4 · up to 4 wheel(s) off 0.40 s at 48 km/h · Route de Tétouan, Charf-Mghogha · `?dev&car&at=1996,3095.2,3,999`
- **42** sev 4 · up to 2 wheel(s) off 0.38 s at 52 km/h · Route de Tétouan, Jirari · `?dev&car&at=1557.5,2213.3,3,999`
- **43** sev 4 · up to 2 wheel(s) off 0.43 s at 42 km/h · Rue Al Jabal, Dradeb · `?dev&car&at=-2144.7,-978.8,3,999`
- **44** sev 4 · up to 2 wheel(s) off 0.38 s at 45 km/h · (unnamed), Bni Makada · `?dev&car&at=-837.8,3686.8,3,999`
- **45** sev 4 · up to 1 wheel(s) off 0.35 s at 36 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1757.9,3089,3,999`
- **46** sev 4 · up to 2 wheel(s) off 0.42 s at 29 km/h · Rue 66, Beni Ouriaghel · `?dev&car&at=-1930.5,3849.7,3,999`
- **49** sev 3 · up to 4 wheel(s) off 0.33 s at 37 km/h · La Corniche, Dar Barroud · `?dev&car&at=325,-912.5,3,999`
- **50** sev 3 · up to 2 wheel(s) off 0.30 s at 27 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2809.4,3543.1,3,999`
- **51** sev 3 · up to 3 wheel(s) off 0.33 s at 11 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2759.8,3473.6,3,999`
- **52** sev 3 · up to 1 wheel(s) off 0.27 s at 33 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2955.8,3822.6,3,999`
- **53** sev 3 · up to 2 wheel(s) off 0.33 s at 52 km/h · Avenue Moulay Ismail, Moulay Ismaïl · `?dev&car&at=293.9,1525.9,3,999`
- **54** sev 3 · up to 1 wheel(s) off 0.33 s at 36 km/h · Rue Martyre Ibn Hassan Belaid, Casabarata · `?dev&car&at=-1240.2,2490.3,3,999`
- **55** sev 3 · up to 3 wheel(s) off 0.33 s at 42 km/h · Rue 10, Beni Ouriaghel · `?dev&car&at=-1642.8,2897.4,3,999`
- **56** sev 3 · up to 2 wheel(s) off 0.28 s at 31 km/h · Rue 66, Beni Ouriaghel · `?dev&car&at=-1906.9,3824.3,3,999`
- **57** sev 3 · up to 2 wheel(s) off 0.30 s at 39 km/h · Avenue de la Justice, Beni Ouriaghel · `?dev&car&at=-2016,3208.3,3,999`
- **58** sev 3 · up to 2 wheel(s) off 0.28 s at 29 km/h · Rue des Pins, Beni Ouriaghel · `?dev&car&at=-2579.7,2817.7,3,999`
- **119** sev 2 · up to 1 wheel(s) off 0.17 s at 29 km/h · Boulevard Mohamed V, Moulay Ismaïl · `?dev&car&at=991.9,575.4,3,999`
- **120** sev 2 · up to 2 wheel(s) off 0.25 s at 25 km/h · Boulevard Moulay Youssef, Moulay Ismaïl · `?dev&car&at=-222.7,985.7,3,999`
- **121** sev 2 · up to 1 wheel(s) off 0.17 s at 38 km/h · Rue d'Angleterre, Bni Idder · `?dev&car&at=-245.7,-323.3,3,999`
- **122** sev 2 · up to 1 wheel(s) off 0.25 s at 39 km/h · Rue d'Angleterre, Bni Idder · `?dev&car&at=-250.3,-332.1,3,999`
- **123** sev 2 · up to 2 wheel(s) off 0.17 s at 45 km/h · Rue Al-Moujahidine, Marstarkhouch · `?dev&car&at=-2304.6,525.8,3,999`
- **124** sev 2 · up to 1 wheel(s) off 0.25 s at 21 km/h · Boulevard Moulay Rachid, Route de Rabat · `?dev&car&at=-4428.1,3801,3,999`
- **125** sev 2 · up to 2 wheel(s) off 0.18 s at 36 km/h · Av.Moulay Rachid, Boukhalef · `?dev&car&at=-5992.5,4835.2,3,999`
- **126** sev 2 · up to 1 wheel(s) off 0.22 s at 21 km/h · (unnamed), Boukhalef · `?dev&car&at=-7243.4,3519.4,3,999`
- **127** sev 2 · up to 1 wheel(s) off 0.23 s at 38 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7436.4,3600.4,3,999`
- **128** sev 2 · up to 1 wheel(s) off 0.23 s at 28 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7445.5,3607.6,3,999`
- **129** sev 2 · up to 1 wheel(s) off 0.17 s at 28 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7162.1,3672.6,3,999`
- **130** sev 2 · up to 1 wheel(s) off 0.20 s at 22 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=3078.6,3805.4,3,999`
- **131** sev 2 · up to 1 wheel(s) off 0.17 s at 56 km/h · Route de Tétouan, Jirari · `?dev&car&at=1526.2,2159.5,3,999`
- **132** sev 2 · up to 1 wheel(s) off 0.17 s at 43 km/h · Avenue Hassan II, Parc Marchan · `?dev&car&at=-1085.1,-752,3,999`
- **133** sev 2 · up to 2 wheel(s) off 0.17 s at 41 km/h · Avenue Ibn Al Abbar, Marchan · `?dev&car&at=-681,-822.1,3,999`
- **134** sev 2 · up to 1 wheel(s) off 0.22 s at 37 km/h · Rue de la Kasbah, Kasbah · `?dev&car&at=-301.3,-820.5,3,999`
- **135** sev 2 · up to 1 wheel(s) off 0.25 s at 36 km/h · (unnamed), Bni Makada · `?dev&car&at=-660.1,3283.5,3,999`
- **136** sev 2 · up to 2 wheel(s) off 0.18 s at 45 km/h · (unnamed), Bni Makada · `?dev&car&at=-840.5,3697.4,3,999`
- **137** sev 2 · up to 1 wheel(s) off 0.20 s at 43 km/h · (unnamed), Bni Makada · `?dev&car&at=-890,3847.5,3,999`
- **138** sev 2 · up to 1 wheel(s) off 0.17 s at 35 km/h · Rue 1, Beni Ouriaghel · `?dev&car&at=-1496.9,2572.6,3,999`
- **139** sev 2 · up to 1 wheel(s) off 0.17 s at 47 km/h · Rue des Pins, Beni Ouriaghel · `?dev&car&at=-2762.5,3018.2,3,999`

## airborne (8)

- **36** sev 4 · in the air 0.52 s at 37 km/h · La Corniche, Dar Barroud · `?dev&car&at=319.9,-912.6,3,999` · [picture](shots/airborne-36.jpg)
- **59** sev 2 · in the air 0.20 s at 50 km/h · Route de Tétouan, Jirari · `?dev&car&at=1548.6,2199,3,999` · [picture](shots/airborne-59.jpg)
- **140** sev 1 · in the air 0.17 s at 51 km/h · Rue Imam Mouslim, Dradeb · `?dev&car&at=-1243.3,-529.8,3,999` · [picture](shots/airborne-140.jpg)
- **141** sev 1 · in the air 0.15 s at 14 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2853.3,3812.6,3,999` · [picture](shots/airborne-141.jpg)
- **142** sev 1 · in the air 0.18 s at 13 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=3045.4,3609.5,3,999`
- **143** sev 1 · in the air 0.13 s at 48 km/h · Route de Tétouan, Charf-Mghogha · `?dev&car&at=1995.3,3093.8,3,999`
- **144** sev 1 · in the air 0.13 s at 51 km/h · Route de Tétouan, Jirari · `?dev&car&at=1568.7,2232.3,3,999`
- **145** sev 1 · in the air 0.13 s at 33 km/h · Rue 17, Beni Ouriaghel · `?dev&car&at=-1799.8,3165.5,3,999`

## offAsphalt (2)

- **47** sev 3 · 1.4 s off the drawn asphalt on the street line · Boulevard Moulay Rachid, Route de Rabat · `?dev&car&at=-4425.3,3811.1,3,999` · [picture](shots/offAsphalt-47.jpg)
- **48** sev 3 · 1.6 s off the drawn asphalt on the street line · (unnamed), Charf-Mghogha · `?dev&car&at=2888.6,3530,3,999` · [picture](shots/offAsphalt-48.jpg)

## deadEnd (47)

- **60** sev 2 · no way on for a car · Avenue Ludwig Van Beethoven, Moulay Ismaïl · `?dev&car&at=757.8,1142.4,3,999` · [picture](shots/deadEnd-60.jpg)
- **61** sev 2 · no way on for a car · Rue Sidi Bourqia, Marchan · `?dev&car&at=-446.2,-416.8,3,999` · [picture](shots/deadEnd-61.jpg)
- **62** sev 2 · no way on for a car · Avenue Josafat, Marchan · `?dev&car&at=-584.7,-543.2,3,999` · [picture](shots/deadEnd-62.jpg)
- **63** sev 2 · no way on for a car · (unnamed), Marchan · `?dev&car&at=-542.1,-486,3,999` · [picture](shots/deadEnd-63.jpg)
- **64** sev 2 · no way on for a car · Avenue Sidi Boukhari, Marstarkhouch · `?dev&car&at=-1532.1,-11.2,3,999`
- **65** sev 2 · no way on for a car · Avenue Sidi Amar, Marstarkhouch · `?dev&car&at=-1540.3,100.5,3,999`
- **66** sev 2 · no way on for a car · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7526.5,3498.4,3,999`
- **67** sev 2 · no way on for a car · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7514.8,3540.6,3,999`
- **68** sev 2 · no way on for a car · (unnamed), Boukhalef · `?dev&car&at=-7528.2,3645.1,3,999`
- **69** sev 2 · no way on for a car · (unnamed), Boukhalef · `?dev&car&at=-7504.1,3756.9,3,999`
- **70** sev 2 · no way on for a car · (unnamed), Boukhalef · `?dev&car&at=-7134.7,3487.3,3,999`
- **71** sev 2 · no way on for a car · (unnamed), Boukhalef · `?dev&car&at=-7164.4,3374.9,3,999`
- **72** sev 2 · no way on for a car · (unnamed), Boukhalef · `?dev&car&at=-7253.4,3378.5,3,999`
- **73** sev 2 · no way on for a car · (unnamed), Boukhalef · `?dev&car&at=-6811.5,3377.3,3,999`
- **74** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2704.6,3597.7,3,999`
- **75** sev 2 · no way on for a car · Route de Tétouan, Charf-Mghogha · `?dev&car&at=2477.5,3813.6,3,999`
- **76** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2587.9,3660.9,3,999`
- **77** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2947.6,3882.1,3,999`
- **78** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2677.9,3817.5,3,999`
- **79** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2799.1,3904.6,3,999`
- **80** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2879.2,3903.3,3,999`
- **81** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=2858.8,3767.8,3,999`
- **82** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=3053.3,3909.2,3,999`
- **83** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=3069.2,3894.7,3,999`
- **84** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=3009.7,3832.4,3,999`
- **85** sev 2 · no way on for a car · (unnamed), Charf-Mghogha · `?dev&car&at=3178,3730.1,3,999`
- **86** sev 2 · no way on for a car · Boulevard Prince Heritier, Moulay Ismaïl · `?dev&car&at=470.7,1096.7,3,999`
- **87** sev 2 · no way on for a car · Rue Segelmassa, Moulay Ismaïl · `?dev&car&at=543.7,1031.7,3,999`
- **88** sev 2 · no way on for a car · (unnamed), Marchan · `?dev&car&at=-415.2,-487.7,3,999`
- **89** sev 2 · no way on for a car · (unnamed), Marchan · `?dev&car&at=-702.8,-521.9,3,999`
- **90** sev 2 · no way on for a car · Rue Hassan 1, Marchan · `?dev&car&at=-669.7,-576.6,3,999`
- **91** sev 2 · no way on for a car · Avenue Hassan II, Marchan · `?dev&car&at=-701.6,-506.3,3,999`
- **92** sev 2 · no way on for a car · (unnamed), Dradeb · `?dev&car&at=-1418.9,-939.9,3,999`
- **93** sev 2 · no way on for a car · Avenue Hassan II, Parc Marchan · `?dev&car&at=-1149.4,-871.4,3,999`
- **94** sev 2 · no way on for a car · Avenue Ibn Hazm, Marchan · `?dev&car&at=-894.6,-653.9,3,999`
- **95** sev 2 · no way on for a car · Avenue Hassan II, Iberia · `?dev&car&at=-718,-449.6,3,999`
- **96** sev 2 · no way on for a car · (unnamed), Parc Marchan · `?dev&car&at=-632,-1113,3,999`
- **97** sev 2 · no way on for a car · (unnamed), Bni Makada · `?dev&car&at=-921,3899.9,3,999`
- **98** sev 2 · no way on for a car · Avenue Moulay Abdelaziz, Casabarata · `?dev&car&at=-917.9,2374.1,3,999`
- **99** sev 2 · no way on for a car · Rue Valence, Casabarata · `?dev&car&at=-1066.6,2460,3,999`
- **100** sev 2 · no way on for a car · Rue Valence, Casabarata · `?dev&car&at=-1225.5,2444.3,3,999`
- **101** sev 2 · no way on for a car · Rue 66, Beni Ouriaghel · `?dev&car&at=-2027.3,3908.1,3,999`
- **102** sev 2 · no way on for a car · Rue 129, Beni Ouriaghel · `?dev&car&at=-1948.7,3908.1,3,999`
- **103** sev 2 · no way on for a car · (unnamed), Route de Rabat · `?dev&car&at=-3582.8,3765.4,3,999`
- **104** sev 2 · no way on for a car · (unnamed), Route de Rabat · `?dev&car&at=-3577.9,3838.6,3,999`
- **105** sev 2 · no way on for a car · (unnamed), Route de Rabat · `?dev&car&at=-3678.3,3788.7,3,999`
- **106** sev 2 · no way on for a car · (unnamed), Route de Rabat · `?dev&car&at=-3557.2,3898.2,3,999`

## hitWall (4)

- **107** sev 2 · a building hit 5.0 m from the street line · Rue Assad Ibn Al Farrat, Marchan · `?dev&car&at=-582,-968.2,3,999` · [picture](shots/hitWall-107.jpg)
- **108** sev 2 · a building hit 4.6 m from the street line · Avenue Ibn Al Abbar, Marchan · `?dev&car&at=-438,-708.8,3,999` · [picture](shots/hitWall-108.jpg)
- **109** sev 2 · a building hit 2.4 m from the street line · (unnamed), Parc Marchan · `?dev&car&at=-629.9,-1112.1,3,999` · [picture](shots/hitWall-109.jpg)
- **110** sev 2 · a building hit 2.9 m from the street line · Rue Shakespeare, Parc Marchan · `?dev&car&at=-1187.5,-1172.2,3,999` · [picture](shots/hitWall-110.jpg)

## jolt (17)

- **111** sev 2 · roll 1.9 rad/s at 50 km/h · Avenue Moussa Bnou Noussair, Boulevard Pasteur · `?dev&car&at=283.3,142.7,3,999` · [picture](shots/jolt-111.jpg)
- **112** sev 2 · roll 1.9 rad/s at 53 km/h · Rue Imam Mouslim, Iberia · `?dev&car&at=-1229.2,-526.6,3,999` · [picture](shots/jolt-112.jpg)
- **113** sev 2 · roll 2.1 rad/s at 35 km/h · Rocade des Deux Mers, Boukhalef · `?dev&car&at=-7438,3599.3,3,999` · [picture](shots/jolt-113.jpg)
- **114** sev 2 · roll 1.6 rad/s at 38 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=3046.8,3605.3,3,999` · [picture](shots/jolt-114.jpg)
- **115** sev 2 · roll 2.1 rad/s at 49 km/h · Route de Tétouan, Charf-Mghogha · `?dev&car&at=1992.9,3090,3,999`
- **116** sev 2 · roll 1.6 rad/s at 52 km/h · Route de Tétouan, Jirari · `?dev&car&at=1577.3,2247.9,3,999`
- **117** sev 2 · roll 1.6 rad/s at 48 km/h · (unnamed), Bni Makada · `?dev&car&at=-1004.9,3793.8,3,999`
- **118** sev 2 · roll 1.6 rad/s at 54 km/h · Rue des Pins, Beni Ouriaghel · `?dev&car&at=-2995,3186.4,3,999`
- **161** sev 1 · pitch 1.4 rad/s at 52 km/h · Rue Imam Mouslim, Iberia · `?dev&car&at=-1230.8,-527,3,999`
- **162** sev 1 · pitch 1.4 rad/s at 44 km/h · La Corniche, Dar Barroud · `?dev&car&at=328.2,-912.3,3,999`
- **163** sev 1 · roll 1.4 rad/s at 47 km/h · Rocade Dradeb, Marstarkhouch · `?dev&car&at=-1727.8,-11.5,3,999`
- **164** sev 1 · roll 1.5 rad/s at 21 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2890.4,3532.4,3,999`
- **165** sev 1 · roll 1.5 rad/s at 12 km/h · (unnamed), Charf-Mghogha · `?dev&car&at=2854.7,3813.9,3,999`
- **166** sev 1 · roll 1.4 rad/s at 51 km/h · Route de Tétouan, Charf-Mghogha · `?dev&car&at=1999,3100.4,3,999`
- **167** sev 1 · roll 1.4 rad/s at 32 km/h · (unnamed), Bni Makada · `?dev&car&at=-922.3,3828.2,3,999`
- **168** sev 1 · roll 1.4 rad/s at 8 km/h · Rue Martyre Ibn Hassan Belaid, Casabarata · `?dev&car&at=-1249.6,2492.9,3,999`
- **169** sev 1 · roll 1.5 rad/s at 47 km/h · Rue des Pins, Beni Ouriaghel · `?dev&car&at=-2981.5,3180,3,999`

## botOff (15)

- **146** sev 1 · stopped 5.7 m off the line (a building ahead): the bot missed the street, not the city · Avenue Ludwig Van Beethoven, Moulay Ismaïl · `?dev&car&at=815.2,1005.2,3,999` · [picture](shots/botOff-146.jpg)
- **147** sev 1 · stopped 6.2 m off the line (a building ahead): the bot missed the street, not the city · (unnamed), Tanger Free Zone · `?dev&car&at=-9281.5,6976.2,3,999` · [picture](shots/botOff-147.jpg)
- **148** sev 1 · stopped 10.3 m off the line (a building ahead): the bot missed the street, not the city · (unnamed), Charf-Mghogha · `?dev&car&at=2591.1,3528.8,3,999` · [picture](shots/botOff-148.jpg)
- **149** sev 1 · stopped 9.2 m off the line (no asphalt ahead): the bot missed the street, not the city · (unnamed), Charf-Mghogha · `?dev&car&at=2668.4,3405.1,3,999` · [picture](shots/botOff-149.jpg)
- **150** sev 1 · stopped 10.7 m off the line (a building ahead): the bot missed the street, not the city · (unnamed), Charf-Mghogha · `?dev&car&at=2759.7,3846.2,3,999`
- **151** sev 1 · stopped 7.0 m off the line (a building ahead): the bot missed the street, not the city · (unnamed), Charf-Mghogha · `?dev&car&at=2954.1,3765.4,3,999`
- **152** sev 1 · stopped 8.2 m off the line (a building ahead): the bot missed the street, not the city · Avenue Ibn Al Abbar, Jnan Kaptan · `?dev&car&at=-353.7,-695.1,3,999`
- **153** sev 1 · stopped 8.0 m off the line (a building ahead): the bot missed the street, not the city · (unnamed), Marchan · `?dev&car&at=-424.5,-524.1,3,999`
- **154** sev 1 · stopped 5.0 m off the line (no asphalt ahead): the bot missed the street, not the city · Rue Assad Ibn Al Farrat, Marchan · `?dev&car&at=-579.6,-968.2,3,999`
- **155** sev 1 · stopped 4.4 m off the line (a building ahead): the bot missed the street, not the city · Avenue Ibn Al Abbar, Marchan · `?dev&car&at=-437.1,-708.5,3,999`
- **156** sev 1 · stopped 10.5 m off the line (a building ahead): the bot missed the street, not the city · Rue d'Italie, Oued Aherdan · `?dev&car&at=-139.9,-592.3,3,999`
- **157** sev 1 · stopped 12.6 m off the line (no asphalt ahead): the bot missed the street, not the city · Avenue Ibn Al Abbar, Marchan · `?dev&car&at=-713.5,-855.6,3,999`
- **158** sev 1 · stopped 9.6 m off the line (a building ahead): the bot missed the street, not the city · Avenue Hadj Mohamed Tazi, Parc Marchan · `?dev&car&at=-681.4,-974.1,3,999`
- **159** sev 1 · stopped 11.1 m off the line (a building ahead): the bot missed the street, not the city · Rue Martyre Ibn Hassan Belaid, Casabarata · `?dev&car&at=-1225.9,2478.1,3,999`
- **160** sev 1 · stopped 11.7 m off the line (no asphalt ahead): the bot missed the street, not the city · (unnamed), Route de Rabat · `?dev&car&at=-3639.9,3887.8,3,999`
