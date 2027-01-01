// Build from a disposable checkout of BaziGo (see docs/ORACLE-CHECKS.md).
package main

import (
	"bufio"
	"fmt"
	"io"
	"os"

	bazi "github.com/warrially/BaziGo"
)

func main() {
	in := bufio.NewReader(os.Stdin)
	for {
		var y, m, d, h, min int
		_, err := fmt.Fscan(in, &y, &m, &d, &h, &min)
		if err == io.EOF {
			return
		}
		if err != nil {
			panic(err)
		}
		// The combined birth chart requires an extra lunar conversion. Probe
		// the solar-only four-pillar API independently, and record both statuses.
		solar, err := bazi.NewSolarDateE(y, m, d, h, min, 0)
		if err != nil {
			panic(err)
		}
		p := bazi.NewSiZhu(solar, solar.ToBaziDate())
		b, err := bazi.GetBaziE(y, m, d, h, min, 0, bazi.SEX_MALE)
		if err != nil {
			fmt.Printf("%s|", err.Error())
		} else {
			if b.SiZhu().String() != p.String() {
				panic("inconsistent oracles")
			}
			fmt.Print("ok|")
		}
		fmt.Println(p.YearZhu(), p.MonthZhu(), p.DayZhu(), p.HourZhu())
	}
}
