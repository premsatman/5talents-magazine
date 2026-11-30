# Hanoi carousel — 8 slides, rebuilt 27 Nov with the archdiocese photos

Replaces the 4-slide 2160×2700 set that went out on Instagram at 10:45 IST.
Credit line on every photo slide and in the caption: **Ảnh: BTT TGP Hà Nội** —
keep the Vietnamese form, not an English translation.

1. **Cover** — the procession of bishops on the red carpet.
   *Most missions left buildings. This one left an alphabet.*
2. **15,000** — came to Sở Kiện to open the Holy Year.
3. **Photo** — the marquee and the crowd. *One marquee, seventy kilometres south of Hanoi.*
4. **1627** — the year de Rhodes reached Đàng Ngoài.
5. **Photo** — a woman venerating a reliquary.
   *The date was not chosen for the Jesuit. It is the feast of the Vietnamese Martyrs.*
6. **Quote** — Cùng nhau loan báo Tin Mừng, the motto on the official jubilee logo.
7. **Statement** — quốc ngữ and the 1651 dictionary.
8. **CTA**.

## Instagram caption

In 1627 a French Jesuit landed in Đàng Ngoài — Tonkin, northern Vietnam. On Tuesday about
fifteen thousand people gathered at the Sở Kiện shrine to open a Holy Year for the four
centuries since.

The date wasn't chosen for him. 24 November is the feast of St Andrew Dũng Lạc and the
Vietnamese Martyrs. The jubilee doesn't begin with the missionary's arrival — it begins
with what the country did with what he brought.

Swipe for the arc. He is remembered in Vietnam as Cha Đắc Lộ, and outside the church for
the alphabet: quốc ngữ, the script on every shopfront in the country, came out of that
mission.

Most missions of that era left buildings. This one left the way a hundred million people
write.

Ảnh: BTT TGP Hà Nội

#Vietnam #Hanoi #NamThanh2027 #CatholicChurch #AsianChristians #AlexandreDeRhodes
#QuocNgu #ChurchHistory #5TalentsMagazine

**First comment:** Full piece → https://www.5talentsmag.com/faith/hanoi-holy-year-400-years-evangelisation-vietnam

## Note on the photo of the reliquary

Slide 5 shows a woman kissing a glass reliquary case. Given the day it is almost certainly
the relics of the Vietnamese Martyrs, but no caption we have says so, so the slide says
only what is visible and what the date is. Don't upgrade it to "the relics of the martyrs"
without the archdiocese confirming.

## Generator note

`carousel.py` now has a fifth slide kind, `photo`: a full-bleed image with a caption block
beneath it, same grammar as the cover but without the big headline. It takes `src`,
`caption`, and optional `focus`, `crop` and `credit` on the slide itself, falling back to
the article's. The `fonts/` folder the script imports was missing from this directory —
it's there now, with Vietnamese-capable faces (Bebas and Poppins have no Vietnamese
diacritics, so body text uses Inter).

---

## Permission granted — 27 November 2026

The Communications Office of the Archdiocese of Hanoi replied the same day the request
went out. Terms, which are now standing for this story:

- **All photographs of the opening celebration** may be used, not just one or two.
- **The official Holy Year logo** may be used.
- **Required credit, exactly:** `Ảnh: BTT TGP Hà Nội` — *not* "Ảnh: Tổng Giáo phận Hà Nội",
  which is what the first version of these slides and the article carried. All corrected.
- **A link to tonggiaophanhanoi.org must appear in the article.** Two are in now.

They also answered the one open question: the Holy Year closes with a Mass at Sở Kiện at
**10am on Wednesday 24 November 2027**, presided over by Archbishop Giuse Vũ Văn Thiên —
a year to the day after it opened, on the martyrs' feast again. That date was in none of
the published reports. It is in the article now, in the body, the At a glance list and the
FAQ.

Their jubilee page, worth mining later for the 2027 programme:
https://www.tonggiaophanhanoi.org/nam-thanh-2027/
(it refuses automated fetching — open it in a browser).
