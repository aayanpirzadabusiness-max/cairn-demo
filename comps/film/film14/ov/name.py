def post(im,u,t):
    """the figures are the software's own, for its sample fleets"""
    m=word('Sample fleets',30,pl=True); lay(im,m,1790-m.shape[1]+10,H-48,.78*io((u-WT('name')['when']-.05)/.3)*(1-io((u-9.92)/.18)),(214,206,198)); return im
